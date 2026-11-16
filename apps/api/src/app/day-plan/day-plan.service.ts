import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  PrismaService,
  TaskStatus as TaskStatusRecord,
  type DayPlan,
  type DayPlanTask,
} from '@lifehub/database';
import {
  calendarDaysInRange,
  isValidRhythm,
  materializesOccurrences,
  polishCalendarDay,
  summarizeDay,
  templatesDueOn,
  type DayPlanView,
  type DaySummaryView,
  type RecurringTaskTemplate,
  type TaskView,
} from '@lifehub/domain';
import {
  dateColumnOf,
  dayOfDateColumn,
  normalizedNote,
  TASK_ORDER,
  taskStatusOf,
  taskStatusRecordOf,
  taskViewOf,
} from './day-plan-records';
import type {
  CreateTaskDto,
  ReorderTasksDto,
  UpdateTaskDto,
} from './day-plan.dto';

/** A Zadanie cykliczne ready to be materialized. */
interface MaterializableTemplate extends RecurringTaskTemplate {
  title: string;
  note: string | null;
}

/**
 * Plan dnia (#121): reading a day (and the day axis), Ułożony plan, and the
 * Zadania of a day. Occurrences of Zadania cykliczne are materialized lazily
 * when a day from today on is read or written — idempotently, one per
 * (template, day) — and never for past days. Owned per-user.
 */
@Injectable()
export class DayPlanService {
  private readonly logger = new Logger(DayPlanService.name);

  constructor(private readonly prisma: PrismaService) {}

  // region reading

  /** The Plan dnia of `day`, with its due occurrences materialized. */
  async getPlan(userId: string, day: string): Promise<DayPlanView> {
    const today = this.today();
    const plan = await this.readPlan(userId, day, today);
    return this.planView(plan, day, today);
  }

  /**
   * The day axis `from`…`to`: per-day counts and whether each day is Ułożony.
   * Read-only — occurrences still to come are counted, not created.
   */
  async listDays(
    userId: string,
    from: string,
    to: string,
  ): Promise<DaySummaryView[]> {
    const today = this.today();
    const [plans, templates] = await Promise.all([
      this.prisma.dayPlan.findMany({
        where: {
          userId,
          date: { gte: dateColumnOf(from), lte: dateColumnOf(to) },
        },
        include: {
          tasks: {
            select: { status: true, recurringTaskId: true, deletedAt: true },
          },
        },
      }),
      this.activeTemplates(userId),
    ]);
    const plansByDay = new Map(
      plans.map((plan) => [dayOfDateColumn(plan.date), plan]),
    );
    return calendarDaysInRange(from, to).map((day) => {
      const plan = plansByDay.get(day);
      const tasks = plan?.tasks ?? [];
      return summarizeDay(
        {
          day,
          exists: Boolean(plan),
          planned: Boolean(plan?.plannedAt),
          taskStatuses: tasks
            .filter((task) => task.deletedAt === null)
            .map((task) => taskStatusOf(task.status)),
          materializedIds: new Set(
            tasks.flatMap((task) => task.recurringTaskId ?? []),
          ),
        },
        templates,
        today,
      );
    });
  }

  // endregion

  // region plan

  /** Marks the plan of `day` Ułożony (idempotent — the first moment stays). */
  async approve(userId: string, day: string): Promise<DayPlanView> {
    const today = this.today();
    let plan = await this.requirePlan(userId, day, today);
    if (!plan.plannedAt) {
      plan = await this.prisma.dayPlan.update({
        where: { id: plan.id },
        data: { plannedAt: new Date() },
      });
      this.logger.log(`Day plan ${plan.id} (${day}) is now Ułożony`);
    }
    return this.planView(plan, day, today);
  }

  /**
   * The plan of `day`, created when missing, with its due occurrences — the
   * plan every write onto a day goes to.
   */
  async requirePlan(
    userId: string,
    day: string,
    today = this.today(),
  ): Promise<DayPlan> {
    return (
      (await this.readPlan(userId, day, today)) ??
      (await this.upsertPlan(userId, day))
    );
  }

  /** The position right after the plan's last Zadanie. */
  async nextPosition(dayPlanId: string): Promise<number> {
    const { _max } = await this.prisma.dayPlanTask.aggregate({
      where: { dayPlanId },
      _max: { position: true },
    });
    return (_max.position ?? -1) + 1;
  }

  // endregion

  // region tasks

  /** Appends a one-off Zadanie to the plan of `day`. */
  async addTask(
    userId: string,
    day: string,
    dto: CreateTaskDto,
  ): Promise<TaskView> {
    const today = this.today();
    const plan = await this.requirePlan(userId, day, today);
    const task = await this.prisma.dayPlanTask.create({
      data: {
        dayPlanId: plan.id,
        title: dto.title.trim(),
        note: normalizedNote(dto.note) ?? null,
        position: await this.nextPosition(plan.id),
      },
    });
    this.logger.log(`Added task ${task.id} to day plan ${plan.id}`);
    return taskViewOf(task, day, today);
  }

  /** Edits a Zadanie; `status` ticks (`done`), unticks (`todo`) or skips it. */
  async updateTask(
    userId: string,
    id: string,
    dto: UpdateTaskDto,
  ): Promise<TaskView> {
    const owned = await this.ownedTask(userId, id);
    const note = normalizedNote(dto.note);
    const task = await this.prisma.dayPlanTask.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(note !== undefined ? { note } : {}),
        ...(dto.status !== undefined
          ? this.statusChange(owned, taskStatusRecordOf(dto.status))
          : {}),
      },
    });
    this.logger.log(`Updated task ${id}`);
    return taskViewOf(task, dayOfDateColumn(owned.dayPlan.date), this.today());
  }

  /**
   * Removes a Zadanie. A one-off is deleted; an occurrence keeps a tombstone
   * so reading the day does not materialize it again.
   */
  async removeTask(userId: string, id: string): Promise<void> {
    const task = await this.ownedTask(userId, id);
    if (task.recurringTaskId) {
      await this.prisma.dayPlanTask.update({
        where: { id },
        data: { deletedAt: new Date() },
      });
    } else {
      await this.prisma.dayPlanTask.delete({ where: { id } });
    }
    this.logger.log(`Removed task ${id}`);
  }

  /** Sets the manual order of a day — `taskIds` must list every Zadanie of it. */
  async reorder(
    userId: string,
    day: string,
    dto: ReorderTasksDto,
  ): Promise<DayPlanView> {
    const today = this.today();
    const plan = await this.readPlan(userId, day, today);
    if (!plan) {
      throw new NotFoundException(`No day plan on ${day}`);
    }
    const tasks = await this.visibleTasks(plan.id);
    const planTaskIds = new Set(tasks.map((task) => task.id));
    if (
      dto.taskIds.length !== planTaskIds.size ||
      !dto.taskIds.every((taskId) => planTaskIds.has(taskId))
    ) {
      throw new BadRequestException(
        `taskIds must list every task of ${day} exactly once`,
      );
    }
    await this.prisma.$transaction(
      dto.taskIds.map((taskId, position) =>
        this.prisma.dayPlanTask.update({
          where: { id: taskId },
          data: { position },
        }),
      ),
    );
    this.logger.log(`Reordered day plan ${plan.id}`);
    return this.planView(plan, day, today);
  }

  // endregion

  // region internals

  private today(): string {
    return polishCalendarDay(new Date());
  }

  /**
   * The plan of `day` as of `today`, its due occurrences materialized. A day
   * with no plan is created only when there is an occurrence to put on it;
   * `null` = brak planu.
   */
  private async readPlan(
    userId: string,
    day: string,
    today: string,
  ): Promise<DayPlan | null> {
    const existing = await this.prisma.dayPlan.findUnique({
      where: { userId_date: { userId, date: dateColumnOf(day) } },
    });
    if (!materializesOccurrences(day, today)) return existing;
    const due = await this.templatesDue(userId, day, existing);
    if (!due.length) return existing;
    const plan = existing ?? (await this.upsertPlan(userId, day));
    await this.appendOccurrences(plan.id, due);
    return plan;
  }

  private upsertPlan(userId: string, day: string): Promise<DayPlan> {
    const date = dateColumnOf(day);
    return this.prisma.dayPlan.upsert({
      where: { userId_date: { userId, date } },
      create: { userId, date },
      update: {},
    });
  }

  private async templatesDue(
    userId: string,
    day: string,
    plan: DayPlan | null,
  ): Promise<MaterializableTemplate[]> {
    const [templates, occurrences] = await Promise.all([
      this.activeTemplates(userId),
      plan
        ? this.prisma.dayPlanTask.findMany({
            where: { dayPlanId: plan.id, recurringTaskId: { not: null } },
            select: { recurringTaskId: true },
          })
        : [],
    ]);
    return templatesDueOn(
      templates,
      day,
      new Set(occurrences.flatMap((task) => task.recurringTaskId ?? [])),
    );
  }

  /**
   * Upserts the occurrences after the plan's last Zadanie. `skipDuplicates`
   * on the (template, plan) key makes a concurrent read a no-op.
   */
  private async appendOccurrences(
    dayPlanId: string,
    templates: readonly MaterializableTemplate[],
  ): Promise<void> {
    const firstPosition = await this.nextPosition(dayPlanId);
    const { count } = await this.prisma.dayPlanTask.createMany({
      data: templates.map((template, offset) => ({
        dayPlanId,
        title: template.title,
        note: template.note,
        recurringTaskId: template.id,
        position: firstPosition + offset,
      })),
      skipDuplicates: true,
    });
    this.logger.log(
      `Materialized ${count} occurrence(s) in day plan ${dayPlanId}`,
    );
  }

  /** Active, not deleted Zadania cykliczne in creation order. */
  private async activeTemplates(
    userId: string,
  ): Promise<MaterializableTemplate[]> {
    const rows = await this.prisma.recurringTask.findMany({
      where: { userId, active: true, deletedAt: null },
      orderBy: { createdAt: 'asc' },
    });
    return rows.flatMap((row) => {
      if (!isValidRhythm(row.rhythm)) {
        this.logger.warn(
          `Not materializing recurring task ${row.id}: malformed rhythm`,
        );
        return [];
      }
      return [
        {
          id: row.id,
          title: row.title,
          note: row.note,
          rhythm: row.rhythm,
          active: row.active,
        },
      ];
    });
  }

  private visibleTasks(dayPlanId: string): Promise<DayPlanTask[]> {
    return this.prisma.dayPlanTask.findMany({
      where: { dayPlanId, deletedAt: null },
      orderBy: TASK_ORDER,
    });
  }

  private async planView(
    plan: DayPlan | null,
    day: string,
    today: string,
  ): Promise<DayPlanView> {
    const tasks = plan ? await this.visibleTasks(plan.id) : [];
    return {
      date: day,
      exists: Boolean(plan),
      plannedAt: plan?.plannedAt?.toISOString() ?? null,
      tasks: tasks.map((task) => taskViewOf(task, day, today)),
    };
  }

  private async ownedTask(
    userId: string,
    id: string,
  ): Promise<DayPlanTask & { dayPlan: DayPlan }> {
    const task = await this.prisma.dayPlanTask.findFirst({
      where: { id, deletedAt: null, dayPlan: { userId } },
      include: { dayPlan: true },
    });
    if (!task) {
      throw new NotFoundException(`Task ${id} not found`);
    }
    return task;
  }

  /** `completedAt` follows the status; re-ticking keeps the first moment. */
  private statusChange(
    task: DayPlanTask,
    status: TaskStatusRecord,
  ): { status: TaskStatusRecord; completedAt: Date | null } {
    switch (status) {
      case TaskStatusRecord.DONE:
        return { status, completedAt: task.completedAt ?? new Date() };
      case TaskStatusRecord.TODO:
      case TaskStatusRecord.SKIPPED:
        return { status, completedAt: null };
    }
  }

  // endregion
}
