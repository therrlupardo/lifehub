import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@lifehub/database';
import {
  isPlannedSessionComplete,
  polishCalendarDay,
  polishDayRange,
} from '@lifehub/domain';
import type {
  DayRange,
  ResolvedTaskRefTarget,
  TaskRefResolver,
} from '../../day-plan/task-ref-resolver';
import { visibleRoutine } from '../training.service';

/**
 * Odwołanie `routine` (#125): a Zadanie pointing at a training routine is done
 * on a day with a fully completed session of that routine started that day
 * (Polish time) — the same completeness the streak counts. Clicking it leads
 * to the routine's start screen. A deleted or archived routine resolves to
 * nothing, leaving a plain Zadanie.
 */
@Injectable()
export class RoutineTaskRefResolver implements TaskRefResolver {
  readonly kind = 'routine';
  private readonly logger = new Logger(RoutineTaskRefResolver.name);

  constructor(private readonly prisma: PrismaService) {}

  async resolve(
    userId: string,
    ids: readonly string[],
    days?: DayRange,
  ): Promise<ReadonlyMap<string, ResolvedTaskRefTarget>> {
    if (!ids.length) return new Map();
    const routines = await this.prisma.routine.findMany({
      where: { id: { in: [...ids] }, ...visibleRoutine(userId) },
      select: { id: true, name: true },
    });
    const doneDays = days
      ? await this.completedDays(
          userId,
          routines.map((routine) => routine.id),
          days,
        )
      : new Map<string, Set<string>>();
    if (routines.length < ids.length) {
      this.logger.debug(
        `${ids.length - routines.length} referenced routine(s) of user ${userId} are gone — their Zadania read as plain`,
      );
    }
    return new Map(
      routines.map((routine) => [
        routine.id,
        {
          title: routine.name,
          url: `/training/routines/${routine.id}`,
          doneDays: doneDays.get(routine.id) ?? new Set<string>(),
        },
      ]),
    );
  }

  async isAvailable(userId: string, id: string): Promise<boolean> {
    const routine = await this.prisma.routine.findFirst({
      where: { id, ...visibleRoutine(userId) },
      select: { id: true },
    });
    return Boolean(routine);
  }

  /** Per routine, the days of `days` with a completed session of it — one query. */
  private async completedDays(
    userId: string,
    routineIds: readonly string[],
    days: DayRange,
  ): Promise<Map<string, Set<string>>> {
    if (!routineIds.length) return new Map();
    const { start, end } = polishDayRange(days.from, days.to);
    const sessions = await this.prisma.trainingSession.findMany({
      where: {
        userId,
        routineId: { in: [...routineIds] },
        startedAt: { gte: start, lt: end },
      },
      select: {
        routineId: true,
        startedAt: true,
        itemsDone: true,
        plannedItemIds: true,
      },
    });
    const byRoutine = new Map<string, Set<string>>();
    for (const session of sessions) {
      if (!isPlannedSessionComplete(session)) continue;
      const routineDays = byRoutine.get(session.routineId) ?? new Set<string>();
      routineDays.add(polishCalendarDay(session.startedAt));
      byRoutine.set(session.routineId, routineDays);
    }
    return byRoutine;
  }
}
