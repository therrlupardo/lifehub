import { Injectable, Logger } from '@nestjs/common';
import {
  catchUpOutcomeOf,
  DAY_PLAN_TASK_ORDER,
  dateColumnOf,
  dayOfDateColumn,
  PrismaService,
  taskStatusOf,
} from '@lifehub/database';
import {
  catchUpSuggestions,
  isValidRhythm,
  polishDayRange,
  routineCompletionDays,
  storedTaskRef,
  taskRefKey,
  tasksToDo,
  type RecurringTaskTemplate,
  type TaskRef,
  type TaskRefColumns,
} from '@lifehub/domain';

/** A Zadanie cykliczne with the title its occurrence would get. */
interface TitledTemplate extends RecurringTaskTemplate {
  title: string;
}

/**
 * Reads a user's Plan dnia for the Plan dnia reminders (#126) straight from
 * the database — the scheduler has no API to call — and answers with the
 * same domain rules the API applies (`tasksToDo`, `catchUpSuggestions`,
 * `effectiveTaskStatus`). Read-only: occurrences still to be materialized
 * are counted, never written; an Odwołanie `routine` is done on a day with a
 * complete session of a not archived routine (`routineCompletionDays`, as the
 * API's routine resolver).
 */
@Injectable()
export class DayPlanReader {
  private readonly logger = new Logger(DayPlanReader.name);

  constructor(private readonly prisma: PrismaService) {}

  /** The titles still to do on `day` (today), in the order the plan shows them. */
  async titlesToDo(userId: string, day: string): Promise<string[]> {
    const [plan, templates] = await Promise.all([
      this.prisma.dayPlan.findUnique({
        where: { userId_date: { userId, date: dateColumnOf(day) } },
        include: { tasks: { orderBy: DAY_PLAN_TASK_ORDER } },
      }),
      this.activeTemplates(userId),
    ]);
    const stored = plan?.tasks ?? [];
    const visible = stored
      .filter((task) => task.deletedAt === null)
      .map((task) => ({
        title: task.title,
        status: taskStatusOf(task.status),
        ref: this.refOf(task),
      }));
    const doneRefKeys = await this.doneRefKeys(
      userId,
      [...visible.map(({ ref }) => ref), ...templates.map(({ ref }) => ref)],
      day,
    );
    return tasksToDo(
      {
        day,
        exists: Boolean(plan),
        planned: Boolean(plan?.plannedAt),
        tasks: visible,
        materializedIds: new Set(
          stored.flatMap((task) => task.recurringTaskId ?? []),
        ),
        doneRefKeys,
      },
      templates,
      day,
    ).map(({ title }) => title);
  }

  /** True when the plan of `day` is Ułożony. */
  async isPlanned(userId: string, day: string): Promise<boolean> {
    const plan = await this.prisma.dayPlan.findUnique({
      where: { userId_date: { userId, date: dateColumnOf(day) } },
      select: { plannedAt: true },
    });
    return Boolean(plan?.plannedAt);
  }

  /** How many Nadrobienie suggestions planning `targetDay` on `today` has. */
  async catchUpCount(
    userId: string,
    targetDay: string,
    today: string,
  ): Promise<number> {
    const source = await this.prisma.dayPlan.findFirst({
      where: {
        userId,
        plannedAt: { not: null },
        date: { lt: dateColumnOf(targetDay) },
      },
      orderBy: { date: 'desc' },
      include: {
        tasks: { where: { deletedAt: null }, orderBy: DAY_PLAN_TASK_ORDER },
      },
    });
    if (!source) return 0;
    const sourceDay = dayOfDateColumn(source.date);
    const refs = source.tasks.map((task) => this.refOf(task));
    const doneRefKeys = await this.doneRefKeys(userId, refs, sourceDay);
    const suggestions = catchUpSuggestions(
      [
        {
          day: sourceDay,
          planned: true,
          tasks: source.tasks.map((task, index) => ({
            id: task.id,
            status: taskStatusOf(task.status),
            recurringTaskId: task.recurringTaskId,
            catchUpOutcome: catchUpOutcomeOf(task.catchUpOutcome),
            refDone: refs[index]
              ? doneRefKeys.has(taskRefKey(refs[index]))
              : false,
          })),
        },
      ],
      targetDay,
      today,
    );
    return suggestions?.tasks.length ?? 0;
  }

  /** Active, not deleted Zadania cykliczne in creation order. */
  private async activeTemplates(userId: string): Promise<TitledTemplate[]> {
    const rows = await this.prisma.recurringTask.findMany({
      where: { userId, active: true, deletedAt: null },
      orderBy: { createdAt: 'asc' },
    });
    return rows.flatMap((row) => {
      if (!isValidRhythm(row.rhythm)) {
        this.logger.warn(`Ignoring recurring task ${row.id}: malformed rhythm`);
        return [];
      }
      return [
        {
          id: row.id,
          title: row.title,
          rhythm: row.rhythm,
          active: row.active,
          ref: this.refOf(row),
        },
      ];
    });
  }

  /** The `taskRefKey`s among `refs` done on `day` — one query for the routines. */
  private async doneRefKeys(
    userId: string,
    refs: readonly (TaskRef | null)[],
    day: string,
  ): Promise<Set<string>> {
    const routineIds = [
      ...new Set(
        refs.flatMap((ref) => (ref?.kind === 'routine' ? [ref.id] : [])),
      ),
    ];
    if (!routineIds.length) return new Set();
    const { start, end } = polishDayRange(day, day);
    const sessions = await this.prisma.trainingSession.findMany({
      where: {
        userId,
        routineId: { in: routineIds },
        startedAt: { gte: start, lt: end },
        routine: { archivedAt: null },
      },
      select: {
        routineId: true,
        startedAt: true,
        itemsDone: true,
        plannedItemIds: true,
      },
    });
    return new Set(
      [...routineCompletionDays(sessions).entries()]
        .filter(([, days]) => days.has(day))
        .map(([id]) => taskRefKey({ kind: 'routine', id })),
    );
  }

  /** The Odwołanie of a row; one of an unknown kind is logged and ignored. */
  private refOf(row: TaskRefColumns): TaskRef | null {
    const ref = storedTaskRef(row);
    if (!ref && row.refKind && row.refId) {
      this.logger.warn(`Ignoring an Odwołanie of unknown kind ${row.refKind}`);
    }
    return ref;
  }
}
