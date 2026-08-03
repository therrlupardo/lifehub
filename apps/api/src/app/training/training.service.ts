import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Prisma, PrismaService, TrainingSession } from '@lifehub/database';
import { isSessionComplete, RoutineItem } from '@lifehub/domain';
import type {
  CreateSessionDto,
  ExerciseDto,
  RoutineDto,
  TrainingSessionDto,
  UpdateSessionDto,
} from './training.dto';

/** The shape a routine is fetched in before mapping to `RoutineDto`. */
type RoutineForDto = Prisma.RoutineGetPayload<{
  include: { items: { include: { exercise: true } } };
}>;

/** Sessions and their routines (id-only items, enough to derive `complete`). */
type SessionForDto = Prisma.TrainingSessionGetPayload<{
  include: { routine: { select: { items: { select: { id: true } } } } };
}>;

const ROUTINE_INCLUDE = {
  items: { include: { exercise: true }, orderBy: { order: 'asc' as const } },
};

/** Home-training routines, exercises and sessions. `Exercise` is global
 * reference content; `Routine.userId` is optional — a routine may be a
 * shared template (`userId: null`) or a user's own; `TrainingSession` is
 * always scoped to the user who performed it (ADR 0001). */
@Injectable()
export class TrainingService {
  private readonly logger = new Logger(TrainingService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Lists the global exercise library. */
  async listExercises(): Promise<ExerciseDto[]> {
    this.logger.log('Listing exercises');
    const exercises = await this.prisma.exercise.findMany({
      orderBy: { name: 'asc' },
    });
    this.logger.log(`Fetched ${exercises.length} exercises`);
    return exercises.map((e) => ({
      id: e.id,
      name: e.name,
      description: e.description,
      media: e.media,
    }));
  }

  /** Lists the user's routines plus shared templates (`userId: null`), each
   * enriched with ordered, exercise-enriched items. */
  async listRoutines(userId: string): Promise<RoutineDto[]> {
    this.logger.log(`Listing routines for user ${userId}`);
    const routines = await this.prisma.routine.findMany({
      where: { OR: [{ userId: null }, { userId }] },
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
      where: { id, OR: [{ userId: null }, { userId }] },
      include: ROUTINE_INCLUDE,
    });
    if (!routine) {
      throw new NotFoundException(`Routine ${id} not found`);
    }
    return this.toRoutineDto(routine);
  }

  /** Creates a training session for a shared or the user's own routine. */
  async createSession(
    userId: string,
    dto: CreateSessionDto,
  ): Promise<TrainingSessionDto> {
    const routine = await this.prisma.routine.findFirst({
      where: { id: dto.routineId, OR: [{ userId: null }, { userId }] },
      select: { items: { select: { id: true } } },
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
        notes: null,
      },
    });
    this.logger.log(`Created training session ${session.id}`);
    return this.toSessionDto(session, routine.items);
  }

  /** Updates a session's checked-off items and/or notes; owner only. */
  async updateSession(
    userId: string,
    id: string,
    dto: UpdateSessionDto,
  ): Promise<TrainingSessionDto> {
    const existing = await this.prisma.trainingSession.findFirst({
      where: { id, userId },
      include: { routine: { select: { items: { select: { id: true } } } } },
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
    return this.toSessionDto(session, existing.routine.items);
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
      include: { routine: { select: { items: { select: { id: true } } } } },
      orderBy: { startedAt: 'desc' },
    });
    this.logger.log(`Fetched ${sessions.length} training sessions`);
    return sessions.map((s: SessionForDto) =>
      this.toSessionDto(s, s.routine.items),
    );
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
        exercise: {
          id: item.exercise.id,
          name: item.exercise.name,
          description: item.exercise.description,
          media: item.exercise.media,
        },
      })),
    };
  }

  private toSessionDto(
    session: TrainingSession,
    routineItems: { id: string }[],
  ): TrainingSessionDto {
    return {
      id: session.id,
      routineId: session.routineId,
      startedAt: session.startedAt.toISOString(),
      itemsDone: session.itemsDone,
      notes: session.notes,
      complete: isSessionComplete(
        { itemsDone: session.itemsDone },
        // Completion only depends on item ids — a partial RoutineItem shape
        // is enough at runtime; cast to satisfy the domain contract's type.
        { items: routineItems as RoutineItem[] },
      ),
    };
  }
}
