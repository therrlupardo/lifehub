import {
  calendarDaysBetween,
  polishCalendarDay,
  shiftCalendarDay,
} from '../polish-calendar';

// Motivational streak of the daily home-training habit (ticket 003): a pure
// function of the set of qualified days, computed live — no stored streak, no
// schedule, no rest days, no freezes.

/**
 * A qualified day (ticket 003): a Polish calendar day with at least one fully
 * completed home-training session — of any training type (stretching,
 * strength, hangboard…) unless a caller filters by type. Several sessions on
 * one day still make one day.
 */
export interface QualifiedDay {
  /** The Polish calendar day, `YYYY-MM-DD`. */
  day: string;
  /** Start of the day's earliest complete session — the contribution moment. */
  firstStartedAt: Date;
}

/** The live motivational streak of home training. */
export interface TrainingStreak {
  /**
   * Consecutive qualified days ending today — or yesterday while today is not
   * done yet (the day is not lost until it is over). 0 once a day was missed.
   */
  current: number;
  /** The longest run of consecutive qualified days ever. */
  longest: number;
  /** Whether today is already a qualified day. */
  doneToday: boolean;
  /** The most recent qualified day up to today, or `null` when there is none. */
  lastQualifiedDay: string | null;
}

/**
 * The qualified days of a list of sessions, oldest first. Only complete
 * sessions qualify; the day is the Polish calendar date of `startedAt`.
 */
export function qualifiedDaysOf(
  sessions: readonly { startedAt: Date; complete: boolean }[],
): QualifiedDay[] {
  const earliestByDay = new Map<string, Date>();
  for (const session of sessions) {
    if (!session.complete) continue;
    const day = polishCalendarDay(session.startedAt);
    const earliest = earliestByDay.get(day);
    if (!earliest || session.startedAt < earliest) {
      earliestByDay.set(day, session.startedAt);
    }
  }
  return [...earliestByDay.entries()]
    .map(([day, firstStartedAt]) => ({ day, firstStartedAt }))
    .sort((left, right) => left.day.localeCompare(right.day));
}

/**
 * The streak at `now` from qualified days (`YYYY-MM-DD`, any order,
 * duplicates allowed). Days after today (Polish time) are ignored.
 */
export function trainingStreak(
  qualifiedDays: Iterable<string>,
  now: Date,
): TrainingStreak {
  const today = polishCalendarDay(now);
  const days = [...new Set(qualifiedDays)].filter((day) => day <= today).sort();
  const daySet = new Set(days);
  const doneToday = daySet.has(today);

  let current = 0;
  let cursor = doneToday ? today : shiftCalendarDay(today, -1);
  while (daySet.has(cursor)) {
    current += 1;
    cursor = shiftCalendarDay(cursor, -1);
  }

  let longest = 0;
  let run = 0;
  let previous: string | null = null;
  for (const day of days) {
    run =
      previous !== null && calendarDaysBetween(previous, day) === 1
        ? run + 1
        : 1;
    longest = Math.max(longest, run);
    previous = day;
  }

  return {
    current,
    longest,
    doneToday,
    lastQualifiedDay: days.length > 0 ? days[days.length - 1] : null,
  };
}
