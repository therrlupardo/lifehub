import { polishCalendarDay } from '../polish-calendar';
import { isPlannedSessionComplete } from './types';

/** A stored training session as far as "routine done on a day" cares. */
export interface RoutineSessionFacts {
  routineId: string;
  startedAt: Date;
  itemsDone: readonly string[];
  plannedItemIds: readonly string[];
}

/**
 * Per routine, the Polish calendar days it was done on: a fully completed
 * session (`isPlannedSessionComplete`, the streak's completeness) started
 * that day. Decides an Odwołanie `routine` (#125) — in the API for the plan
 * and in the scheduler for the Plan dnia reminders (#126).
 */
export function routineCompletionDays(
  sessions: Iterable<RoutineSessionFacts>,
): Map<string, Set<string>> {
  const byRoutine = new Map<string, Set<string>>();
  for (const session of sessions) {
    if (!isPlannedSessionComplete(session)) continue;
    const days = byRoutine.get(session.routineId) ?? new Set<string>();
    days.add(polishCalendarDay(session.startedAt));
    byRoutine.set(session.routineId, days);
  }
  return byRoutine;
}
