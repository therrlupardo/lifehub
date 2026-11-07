import type { Comparator, GoalState, GoalStateInput } from './types';

// Calendar-year bucketing uses the date's local components. The app is
// single-user and self-hosted in the user's own timezone, so the server's
// local calendar matches the user's intended "which year did this happen".
const inYear = (date: Date, year: number): boolean =>
  date.getFullYear() === year;

const satisfies = (
  cmp: Comparator,
  current: number,
  target: number,
): boolean => (cmp === 'GTE' ? current >= target : current <= target);

/**
 * Computes goal state live from a list of contributions. `target` is already
 * a number (resolving the calendar formula belongs to the layer above).
 */
export function computeGoalState(input: GoalStateInput): GoalState {
  const { shape, comparator, target, contributions, year } = input;
  const inRange = contributions.filter((x) => inYear(x.eventDate, year));

  if (shape === 'THRESHOLD') {
    if (inRange.length === 0) {
      return { target, current: null, achieved: false };
    }
    const vals = inRange.map((x) => x.value);
    const current =
      comparator === 'GTE' ? Math.max(...vals) : Math.min(...vals);
    return {
      target,
      current,
      achieved: satisfies(comparator, current, target),
    };
  }

  // CUMULATIVE — annual sum
  const current = inRange.reduce((s, x) => s + x.value, 0);
  return {
    target,
    current,
    achieved: satisfies(comparator, current, target),
  };
}

/**
 * The whole-day target of a CALENDAR goal: `targetFactor` × the source's
 * calendar days, rounded up so the share is really reached — 95% of 365 days
 * is 347 days (346.75 → 347). The product is snapped to the nearest millionth
 * first, so float noise (0.2 × 365 = 73.00000000000001) never adds a day.
 */
export function calendarTarget(
  targetFactor: number,
  calendarDays: number,
): number {
  return Math.ceil(Math.round(targetFactor * calendarDays * 1e6) / 1e6);
}
