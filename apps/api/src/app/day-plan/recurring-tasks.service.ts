import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService, type RecurringTask } from '@lifehub/database';
import { isValidRhythm, type RecurringTaskView } from '@lifehub/domain';
import {
  normalizedNote,
  taskRefColumnsOf,
  taskRefOf,
} from './day-plan-records';
import {
  type TaskRefLookup,
  TaskRefResolverRegistry,
} from './task-ref-resolver.registry';
import type {
  CreateRecurringTaskDto,
  UpdateRecurringTaskDto,
} from './day-plan.dto';

/**
 * CRUD of Zadania cykliczne (#121). A template only feeds days that have no
 * occurrence of it yet: editing, pausing (`active = false`) or deleting it
 * never touches occurrences already in a Plan dnia. Deleting is soft — the
 * row stays for its occurrences. Owned per-user. An Odwołanie (#125) is
 * copied to occurrences on materialization; it must point at an object the
 * user sees.
 */
@Injectable()
export class RecurringTasksService {
  private readonly logger = new Logger(RecurringTasksService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly taskRefs: TaskRefResolverRegistry,
  ) {}

  /** The user's templates in creation order. */
  async list(userId: string): Promise<RecurringTaskView[]> {
    const rows = await this.prisma.recurringTask.findMany({
      where: { userId, deletedAt: null },
      orderBy: { createdAt: 'asc' },
    });
    const refs = await this.taskRefs.lookup(userId, rows.map(taskRefOf));
    return rows.flatMap((row) => this.toView(row, refs) ?? []);
  }

  async create(
    userId: string,
    dto: CreateRecurringTaskDto,
  ): Promise<RecurringTaskView> {
    await this.taskRefs.assertAvailable(userId, dto.ref);
    const row = await this.prisma.recurringTask.create({
      data: {
        userId,
        title: dto.title.trim(),
        note: normalizedNote(dto.note) ?? null,
        rhythm: dto.rhythm,
        active: dto.active ?? true,
        ...taskRefColumnsOf(dto.ref),
      },
    });
    this.logger.log(`Created recurring task ${row.id}`);
    return this.requireView(userId, row);
  }

  async update(
    userId: string,
    id: string,
    dto: UpdateRecurringTaskDto,
  ): Promise<RecurringTaskView> {
    await this.assertOwned(userId, id);
    await this.taskRefs.assertAvailable(userId, dto.ref);
    const note = normalizedNote(dto.note);
    const row = await this.prisma.recurringTask.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(note !== undefined ? { note } : {}),
        ...(dto.rhythm !== undefined ? { rhythm: dto.rhythm } : {}),
        ...(dto.active !== undefined ? { active: dto.active } : {}),
        ...taskRefColumnsOf(dto.ref),
      },
    });
    this.logger.log(`Updated recurring task ${id}`);
    return this.requireView(userId, row);
  }

  /** Retires the template; its occurrences stay in their plans. */
  async remove(userId: string, id: string): Promise<void> {
    await this.assertOwned(userId, id);
    await this.prisma.recurringTask.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    this.logger.log(`Deleted recurring task ${id}`);
  }

  private async assertOwned(userId: string, id: string): Promise<void> {
    const row = await this.prisma.recurringTask.findFirst({
      where: { id, userId, deletedAt: null },
      select: { id: true },
    });
    if (!row) {
      throw new NotFoundException(`Recurring task ${id} not found`);
    }
  }

  /** The view of a row just written — it passed validation, so it maps. */
  private async requireView(
    userId: string,
    row: RecurringTask,
  ): Promise<RecurringTaskView> {
    const refs = await this.taskRefs.lookup(userId, [taskRefOf(row)]);
    const view = this.toView(row, refs);
    if (!view) {
      throw new Error(`Recurring task ${row.id} was stored malformed`);
    }
    return view;
  }

  /** The wire view of a stored template; `null` (logged) for a malformed Rytm. */
  private toView(
    row: RecurringTask,
    refs: TaskRefLookup,
  ): RecurringTaskView | null {
    if (!isValidRhythm(row.rhythm)) {
      this.logger.warn(`Skipping recurring task ${row.id}: malformed rhythm`);
      return null;
    }
    return {
      id: row.id,
      title: row.title,
      note: row.note,
      rhythm: row.rhythm,
      active: row.active,
      ref: refs.target(taskRefOf(row)),
    };
  }
}
