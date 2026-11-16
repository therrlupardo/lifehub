import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
  CatchUpOutcome as CatchUpOutcomeRecord,
  PrismaService,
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
import {
  catchUpOutcomeOf,
  dateColumnOf,
  dayOfDateColumn,
  TASK_ORDER,
  taskStatusOf,
  taskViewOf,
} from './day-plan-records';
import { DayPlanService } from './day-plan.service';

/** A stored Zadanie as a Nadrobienie candidate, its row alongside. */
interface StoredCandidate extends CatchUpCandidate {
  record: DayPlanTask;
}

/**
 * Nadrobienie (#121): suggestions for planning a day from the last Ułożony
 * plan before it, accepting one (a copy with `copiedFromId`; the original
 * stays Pominięte) or dismissing it. Either decision is final.
 */
@Injectable()
export class CatchUpService {
  private readonly logger = new Logger(CatchUpService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly dayPlans: DayPlanService,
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
    return taskViewOf(copy, day, today);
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
          orderBy: TASK_ORDER,
        },
      },
    });
    if (!source) return null;
    const candidates = source.tasks.map((record): StoredCandidate => ({
      id: record.id,
      status: taskStatusOf(record.status),
      recurringTaskId: record.recurringTaskId,
      catchUpOutcome: catchUpOutcomeOf(record.catchUpOutcome),
      record,
    }));
    return catchUpSuggestions(
      [{ day: dayOfDateColumn(source.date), planned: true, tasks: candidates }],
      day,
      today,
    );
  }
}
