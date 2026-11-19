import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
  catchUpOutcomeOf,
  DAY_PLAN_TASK_ORDER,
  CatchUpOutcome as CatchUpOutcomeRecord,
  dateColumnOf,
  dayOfDateColumn,
  PrismaService,
  taskStatusOf,
  TaskStatus as TaskStatusRecord,
  type DayPlanTask,
} from '@lifehub/database';
import {
  catchUpSuggestions,
  polishCalendarDay,
  type CatchUpCandidate,
  type CatchUpSuggestionView,
  type TaskView,
} from '@lifehub/domain';
import { taskRefOf } from './day-plan-records';
import { DayPlanService } from './day-plan.service';
import { TaskRefResolverRegistry } from './task-ref-resolver.registry';

/** A stored Zadanie as a Nadrobienie candidate, its row alongside. */
interface StoredCandidate extends CatchUpCandidate {
  record: DayPlanTask;
}

/**
 * Nadrobienie (#121): suggestions for planning a day from the last Ułożony
 * plan before it, accepting one (a copy with `copiedFromId`; the original
 * stays Pominięte) or dismissing it. Either decision is final. A Zadanie
 * done through its Odwołanie is not left over; a copy keeps the Odwołanie.
 */
@Injectable()
export class CatchUpService {
  private readonly logger = new Logger(CatchUpService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly dayPlans: DayPlanService,
    private readonly taskRefs: TaskRefResolverRegistry,
  ) {}

  /** What planning `day` suggests to catch up, in the source plan's order. */
  async suggestions(
    userId: string,
    day: string,
  ): Promise<CatchUpSuggestionView[]> {
    const found = await this.findSuggestions(userId, day, this.today());
    if (!found) return [];
    return found.tasks.map(({ record }) => ({
      taskId: record.id,
      title: record.title,
      note: record.note,
      fromDate: found.fromDay,
    }));
  }

  /** Copies the suggested Zadanie to the end of `day`'s plan. */
  async accept(userId: string, day: string, taskId: string): Promise<TaskView> {
    const today = this.today();
    const original = await this.requireSuggestion(userId, day, taskId, today);
    const plan = await this.dayPlans.requirePlan(userId, day, today);
    const position = await this.dayPlans.nextPosition(plan.id);
    const [copy] = await this.prisma.$transaction([
      this.prisma.dayPlanTask.create({
        data: {
          dayPlanId: plan.id,
          title: original.title,
          note: original.note,
          position,
          copiedFromId: original.id,
          refKind: original.refKind,
          refId: original.refId,
        },
      }),
      this.prisma.dayPlanTask.update({
        where: { id: original.id },
        data: {
          catchUpOutcome: CatchUpOutcomeRecord.ACCEPTED,
          // On the day of planning the original is still to do — it is
          // Pominięte now that its copy carries it.
          ...(original.status === TaskStatusRecord.TODO
            ? { status: TaskStatusRecord.SKIPPED }
            : {}),
        },
      }),
    ]);
    this.logger.log(`Caught up task ${original.id} as ${copy.id} on ${day}`);
    return this.dayPlans.viewTask(userId, copy, day, today);
  }

  /** Drops the suggestion for good. */
  async dismiss(userId: string, day: string, taskId: string): Promise<void> {
    const original = await this.requireSuggestion(
      userId,
      day,
      taskId,
      this.today(),
    );
    await this.prisma.dayPlanTask.update({
      where: { id: original.id },
      data: { catchUpOutcome: CatchUpOutcomeRecord.DISMISSED },
    });
    this.logger.log(`Dismissed catching up task ${original.id} on ${day}`);
  }

  private today(): string {
    return polishCalendarDay(new Date());
  }

  private async requireSuggestion(
    userId: string,
    day: string,
    taskId: string,
    today: string,
  ): Promise<DayPlanTask> {
    const found = await this.findSuggestions(userId, day, today);
    const suggestion = found?.tasks.find(({ id }) => id === taskId);
    if (!suggestion) {
      throw new NotFoundException(
        `Task ${taskId} is not a catch-up suggestion for ${day}`,
      );
    }
    return suggestion.record;
  }

  /** Reads the last Ułożony plan before `day` and applies the domain rule to it. */
  private async findSuggestions(
    userId: string,
    day: string,
    today: string,
  ): Promise<{ fromDay: string; tasks: StoredCandidate[] } | null> {
    const source = await this.prisma.dayPlan.findFirst({
      where: {
        userId,
        plannedAt: { not: null },
        date: { lt: dateColumnOf(day) },
      },
      orderBy: { date: 'desc' },
      include: {
        tasks: {
          where: { deletedAt: null },
          orderBy: DAY_PLAN_TASK_ORDER,
        },
      },
    });
    if (!source) return null;
    const sourceDay = dayOfDateColumn(source.date);
    const refs = await this.taskRefs.lookup(
      userId,
      source.tasks.map(taskRefOf),
      { from: sourceDay, to: sourceDay },
    );
    const candidates = source.tasks.map((record): StoredCandidate => ({
      id: record.id,
      status: taskStatusOf(record.status),
      recurringTaskId: record.recurringTaskId,
      catchUpOutcome: catchUpOutcomeOf(record.catchUpOutcome),
      refDone: refs.isDone(taskRefOf(record), sourceDay),
      record,
    }));
    return catchUpSuggestions(
      [{ day: sourceDay, planned: true, tasks: candidates }],
      day,
      today,
    );
  }
}
