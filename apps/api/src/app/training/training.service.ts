import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  Exercise,
  Prisma,
  PrismaService,
  TrainingSession,
} from '@lifehub/database';
import {
  isBodyPart,
  isSessionComplete,
  isTrainingType,
  matchesSearch,
  RoutineItem,
  type BodyPart,
  type TrainingType,
} from '@lifehub/domain';
import type {
  CreateSessionDto,
  ExerciseDto,
  ExerciseRequestDto,
  RoutineDto,
  RoutineRequestDto,
  TrainingSessionDto,
  UpdateSessionDto,
} from './training.dto';

/** The shape a routine is fetched in before mapping to `RoutineDto`. */
type RoutineForDto = Prisma.RoutineGetPayload<{
  include: { items: { include: { exercise: true } } };
}>;

const ROUTINE_INCLUDE = {
  items: { include: { exercise: true }, orderBy: { order: 'asc' as const } },
};

/** Optional filters of the exercise library listing. */
interface ExerciseFilter {
  search?: string;
  bodyPart?: BodyPart;
  type?: TrainingType;
}

/** Routines the user may see and edit: shared templates or their own, never archived. */
function visibleRoutine(userId: string) {
  return { archivedAt: null, OR: [{ userId: null }, { userId }] };
}

/** Home-training routines, exercises and sessions. `Exercise` is global
 * reference content; `Routine.userId` is optional — a routine may be a
 * shared template (`userId: null`) or a user's own; `TrainingSession` is
 * always scoped to the user who performed it (ADR 0001).
 *
 * Editing is safe for history: a session snapshots its routine's item ids
 * (`plannedItemIds`) when it starts and its completeness is judged against
 * that snapshot, so replacing a routine's items never flips past sessions;
 * deleting a routine that has sessions only archives it (`archivedAt`). */
@Injectable()
export class TrainingService {
  private readonly logger = new Logger(TrainingService.name);

  constructor(private readonly prisma: PrismaService) {}

  // region exercises

  /** Lists the global exercise library, optionally filtered by name
   * (case- and diacritics-insensitive, the same rule as the web filters),
   * body part and the routine type it is offered to. */
  async listExercises(filter: ExerciseFilter = {}): Promise<ExerciseDto[]> {
    const { search, bodyPart, type } = filter;
    this.logger.log(
      `Listing exercises (search: ${search ?? '-'}, bodyPart: ${bodyPart ?? '-'}, type: ${type ?? '-'})`,
    );
    const exercises = await this.prisma.exercise.findMany({
      where: {
        ...(bodyPart ? { bodyParts: { has: bodyPart } } : {}),
        ...(type ? { trainingTypes: { has: type } } : {}),
      },
      orderBy: { name: 'asc' },
    });
    // The library is ~150 rows: filtering names in memory keeps the
    // diacritics rule identical to the web's, without Postgres `unaccent`.
    const matching = search
      ? exercises.filter((exercise) => matchesSearch(exercise.name, search))
      : exercises;
    this.logger.log(
      `Fetched ${matching.length} of ${exercises.length} exercises`,
    );
    return matching.map((exercise) => this.toExerciseDto(exercise));
  }

  /** Adds a custom exercise to the global library. */
  async createExercise(dto: ExerciseRequestDto): Promise<ExerciseDto> {
    const exercise = await this.prisma.exercise.create({
      data: {
        name: dto.name.trim(),
        description: dto.description?.trim() ?? '',
        media: [],
        helpUrl: this.normalizedHelpUrl(dto.helpUrl) ?? null,
        trainingTypes: dto.trainingTypes,
        bodyParts: dto.bodyParts ?? [],
      },
    });
    this.logger.log(`Created exercise ${exercise.id}`);
    return this.toExerciseDto(exercise);
  }

  /** Patches an exercise's name, description and/or help link. */
  async updateExercise(
    id: string,
    dto: Partial<ExerciseRequestDto>,
  ): Promise<ExerciseDto> {
    const existing = await this.prisma.exercise.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Exercise ${id} not found`);
    }
    const helpUrl = this.normalizedHelpUrl(dto.helpUrl);
    const exercise = await this.prisma.exercise.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description.trim() }
          : {}),
        ...(helpUrl !== undefined ? { helpUrl } : {}),
        ...(dto.trainingTypes !== undefined
          ? { trainingTypes: dto.trainingTypes }
          : {}),
        ...(dto.bodyParts !== undefined ? { bodyParts: dto.bodyParts } : {}),
      },
    });
    this.logger.log(`Updated exercise ${id}`);
    return this.toExerciseDto(exercise);
  }

  // endregion

  // region routines

  /** Lists the user's routines plus shared templates (`userId: null`), each
   * enriched with ordered, exercise-enriched items. Archived ones are hidden. */
  async listRoutines(userId: string): Promise<RoutineDto[]> {
    this.logger.log(`Listing routines for user ${userId}`);
    const routines = await this.prisma.routine.findMany({
      where: visibleRoutine(userId),
      include: ROUTINE_INCLUDE,
      orderBy: { createdAt: 'asc' },
    });
    this.logger.log(`Fetched ${routines.length} routines`);
    return routines.map((r) => this.toRoutineDto(r));
  }

  /** Fetches a single routine, enriched — either a shared template or owned by the user. */
  async getRoutine(userId: string, id: string): Promise<RoutineDto> {
    this.logger.log(`Fetching routine ${id}`);
    const routine = await this.prisma.routine.findFirst({
      where: { id, ...visibleRoutine(userId) },
      include: ROUTINE_INCLUDE,
    });
    if (!routine) {
      throw new NotFoundException(`Routine ${id} not found`);
    }
    return this.toRoutineDto(routine);
  }

  /** Creates a routine owned by the user. */
  async createRoutine(
    userId: string,
    dto: RoutineRequestDto,
  ): Promise<RoutineDto> {
    await this.assertExercisesExist(dto);
    const routine = await this.prisma.routine.create({
      data: {
        userId,
        name: dto.name.trim(),
        type: dto.type,
        items: {
          create: dto.items.map((item, order) => this.itemData(item, order)),
        },
      },
      include: ROUTINE_INCLUDE,
    });
    this.logger.log(`Created routine ${routine.id} for user ${userId}`);
    return this.toRoutineDto(routine);
  }

  /**
   * Replaces a routine's name, type and items in one transaction. Items sent
   * with an `id` are updated IN PLACE (keeping their id, so sessions that
   * checked them off still match), items without one are created, and items
   * left out are deleted — safe, since sessions reference items only by id in
   * `itemsDone` / `plannedItemIds`, never by FK. A shared template is edited
   * in place (single-user MVP).
   */
  async replaceRoutine(
    userId: string,
    id: string,
    dto: RoutineRequestDto,
  ): Promise<RoutineDto> {
    const existing = await this.prisma.routine.findFirst({
      where: { id, ...visibleRoutine(userId) },
      select: { items: { select: { id: true } } },
    });
    if (!existing) {
      throw new NotFoundException(`Routine ${id} not found`);
    }
    const existingIds = new Set(existing.items.map((item) => item.id));
    const unknown = dto.items.find(
      (item) => item.id !== undefined && !existingIds.has(item.id),
    );
    if (unknown) {
      throw new BadRequestException(
        `item ${unknown.id} does not belong to routine ${id}`,
      );
    }
    await this.assertExercisesExist(dto);
    const keptIds = dto.items.flatMap((item) =>
      item.id === undefined ? [] : [item.id],
    );
    const routine = await this.prisma.$transaction(async (transaction) => {
      await transaction.routineItem.deleteMany({
        where: { routineId: id, id: { notIn: keptIds } },
      });
      for (const [order, item] of dto.items.entries()) {
        if (item.id === undefined) {
          await transaction.routineItem.create({
            data: { routineId: id, ...this.itemData(item, order) },
          });
        } else {
          await transaction.routineItem.update({
            where: { id: item.id },
            data: this.itemData(item, order),
          });
        }
      }
      return transaction.routine.update({
        where: { id },
        data: { name: dto.name.trim(), type: dto.type },
        include: ROUTINE_INCLUDE,
      });
    });
    this.logger.log(
      `Replaced routine ${id}: ${dto.items.length} items (${keptIds.length} kept)`,
    );
    return this.toRoutineDto(routine);
  }

  /**
   * Deletes a routine. One that already has sessions is ARCHIVED instead
   * (`archivedAt`) — the sessions keep their FK, history and streak — and its
   * notification rules are removed, since an archived routine can't be started.
   */
  async deleteRoutine(userId: string, id: string): Promise<void> {
    const routine = await this.prisma.routine.findFirst({
      where: { id, ...visibleRoutine(userId) },
      select: { _count: { select: { sessions: true } } },
    });
    if (!routine) {
      throw new NotFoundException(`Routine ${id} not found`);
    }
    if (routine._count.sessions === 0) {
      // Items and notification rules cascade.
      await this.prisma.routine.delete({ where: { id } });
      this.logger.log(`Deleted routine ${id}`);
      return;
    }
    await this.prisma.$transaction([
      this.prisma.notificationRule.deleteMany({ where: { routineId: id } }),
      this.prisma.routine.update({
        where: { id },
        data: { archivedAt: new Date() },
      }),
    ]);
    this.logger.log(
      `Archived routine ${id} — it has ${routine._count.sessions} sessions`,
    );
  }

  // endregion

  // region sessions

  /** Creates a training session for a shared or the user's own routine,
   * snapshotting the routine's current item ids as the plan. */
  async createSession(
    userId: string,
    dto: CreateSessionDto,
  ): Promise<TrainingSessionDto> {
    const routine = await this.prisma.routine.findFirst({
      where: { id: dto.routineId, ...visibleRoutine(userId) },
      select: { items: { select: { id: true }, orderBy: { order: 'asc' } } },
    });
    if (!routine) {
      throw new NotFoundException(`Routine ${dto.routineId} not found`);
    }
    // Trust the incoming timezone-aware moment as-is — never clear the time.
    const startedAt = new Date(dto.startedAt);
    const session = await this.prisma.trainingSession.create({
      data: {
        userId,
        routineId: dto.routineId,
        startedAt,
        itemsDone: [],
        plannedItemIds: routine.items.map((item) => item.id),
        notes: null,
      },
    });
    this.logger.log(`Created training session ${session.id}`);
    return this.toSessionDto(session);
  }

  /** Updates a session's checked-off items and/or notes; owner only. */
  async updateSession(
    userId: string,
    id: string,
    dto: UpdateSessionDto,
  ): Promise<TrainingSessionDto> {
    const existing = await this.prisma.trainingSession.findFirst({
      where: { id, userId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException(`Training session ${id} not found`);
    }
    const session = await this.prisma.trainingSession.update({
      where: { id },
      data: {
        ...(dto.itemsDone !== undefined ? { itemsDone: dto.itemsDone } : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
      },
    });
    this.logger.log(`Updated training session ${id}`);
    return this.toSessionDto(session);
  }

  /** Lists the user's sessions, newest first, optionally filtered. */
  async listSessions(
    userId: string,
    filters: { routineId?: string; from?: Date; to?: Date } = {},
  ): Promise<TrainingSessionDto[]> {
    this.logger.log(`Listing training sessions for user ${userId}`);
    const sessions = await this.prisma.trainingSession.findMany({
      where: {
        userId,
        ...(filters.routineId ? { routineId: filters.routineId } : {}),
        ...(filters.from || filters.to
          ? {
              startedAt: {
                ...(filters.from ? { gte: filters.from } : {}),
                ...(filters.to ? { lte: filters.to } : {}),
              },
            }
          : {}),
      },
      orderBy: { startedAt: 'desc' },
    });
    this.logger.log(`Fetched ${sessions.length} training sessions`);
    return sessions.map((session) => this.toSessionDto(session));
  }

  // endregion

  // region helpers

  /** Rejects a routine request naming an exercise missing from the library. */
  private async assertExercisesExist(dto: RoutineRequestDto): Promise<void> {
    const ids = [...new Set(dto.items.map((item) => item.exerciseId))];
    const found = await this.prisma.exercise.findMany({
      where: { id: { in: ids } },
      select: { id: true },
    });
    if (found.length !== ids.length) {
      const known = new Set(found.map((exercise) => exercise.id));
      const missing = ids.filter((exerciseId) => !known.has(exerciseId));
      throw new BadRequestException(
        `unknown exercise(s): ${missing.join(', ')}`,
      );
    }
  }

  private itemData(item: RoutineRequestDto['items'][number], order: number) {
    return {
      exerciseId: item.exerciseId,
      order,
      sets: item.sets,
      durationS: item.durationS ?? null,
      reps: item.reps ?? null,
      restS: item.restS,
      loadKg: item.loadKg ?? null,
    };
  }

  /** `undefined` = leave as is; blank = clear (`null`); else the trimmed URL. */
  private normalizedHelpUrl(
    helpUrl: string | null | undefined,
  ): string | null | undefined {
    if (helpUrl === undefined) return undefined;
    const trimmed = helpUrl?.trim() ?? '';
    return trimmed === '' ? null : trimmed;
  }

  /** A text[] tag column narrowed to the keys the app knows. The migrations
   * and the validated API only write known keys; anything else is skipped
   * with a warning rather than sent to the web app. */
  private knownKeys<Key extends string>(
    exercise: Exercise,
    column: 'bodyParts' | 'trainingTypes',
    isKnown: (value: unknown) => value is Key,
  ): Key[] {
    const values = exercise[column];
    const known = values.filter(isKnown);
    if (known.length !== values.length) {
      this.logger.warn(
        `Exercise ${exercise.id} has unknown ${column}: ${values
          .filter((value) => !isKnown(value))
          .join(', ')} — skipped`,
      );
    }
    return known;
  }

  private toExerciseDto(exercise: Exercise): ExerciseDto {
    return {
      id: exercise.id,
      name: exercise.name,
      description: exercise.description,
      bodyParts: this.knownKeys(exercise, 'bodyParts', isBodyPart),
      trainingTypes: this.knownKeys(exercise, 'trainingTypes', isTrainingType),
      helpUrl: exercise.helpUrl,
    };
  }

  private toRoutineDto(routine: RoutineForDto): RoutineDto {
    return {
      id: routine.id,
      name: routine.name,
      type: routine.type,
      items: routine.items.map((item) => ({
        id: item.id,
        order: item.order,
        sets: item.sets,
        durationS: item.durationS,
        reps: item.reps,
        restS: item.restS,
        loadKg: item.loadKg,
        exercise: this.toExerciseDto(item.exercise),
      })),
    };
  }

  private toSessionDto(session: TrainingSession): TrainingSessionDto {
    return {
      id: session.id,
      routineId: session.routineId,
      startedAt: session.startedAt.toISOString(),
      itemsDone: session.itemsDone,
      notes: session.notes,
      complete: isSessionComplete(
        { itemsDone: session.itemsDone },
        // Judged against the plan snapshotted at session start, not the
        // routine's current items. Completion only depends on item ids — an
        // id-only shape is enough at runtime; cast for the domain contract.
        {
          items: session.plannedItemIds.map((id) => ({ id })) as RoutineItem[],
        },
      ),
    };
  }

  // endregion
}
