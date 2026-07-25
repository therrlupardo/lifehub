import type { Comparator, GoalState, GoalStateInput } from './types';

const isLeap = (y: number): boolean =>
  (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

/** Number of days in a calendar year. */
export function daysInYear(year: number): number {
  return isLeap(year) ? 366 : 365;
}

// Calendar-year bucketing uses the date's local components. The app is
// single-user and self-hosted in the user's own timezone, so the server's
// local calendar matches the user's intended "which year did this happen".

/** Day of the year (1 = January 1st) for the given date. */
export function dayOfYear(date: Date): number {
  const start = Date.UTC(date.getFullYear(), 0, 1);
  const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.floor((day - start) / 86_400_000) + 1;
}

const inYear = (date: Date, year: number): boolean =>
  date.getFullYear() === year;

const satisfies = (
  cmp: Comparator,
  current: number,
  target: number,
): boolean => (cmp === 'GTE' ? current >= target : current <= target);

const round1 = (n: number): number => Math.round(n * 10) / 10;

/**
 * Computes goal state live from a list of contributions. `target` is already
 * a number (resolving the calendar formula belongs to the layer above).
 */
export function computeGoalState(input: GoalStateInput): GoalState {
  const { shape, comparator, target, contributions, year, asOf } = input;
  const inRange = contributions.filter((x) => inYear(x.eventDate, year));

  if (shape === 'THRESHOLD') {
    if (inRange.length === 0) {
      return { target, current: null, achieved: false, pace: null };
    }
    const vals = inRange.map((x) => x.value);
    const current =
      comparator === 'GTE' ? Math.max(...vals) : Math.min(...vals);
    return {
      target,
      current,
      achieved: satisfies(comparator, current, target),
      pace: null,
    };
  }

  // CUMULATIVE — annual sum + pace
  const current = inRange.reduce((s, x) => s + x.value, 0);
  const currentToDate = inRange
    .filter((x) => x.eventDate <= asOf)
    .reduce((s, x) => s + x.value, 0);

  const asOfYear = asOf.getFullYear();
  const total = daysInYear(year);
  const elapsed =
    asOfYear < year ? 0 : asOfYear > year ? total : dayOfYear(asOf);
  const expected = (target * elapsed) / total;

  return {
    target,
    current,
    achieved: satisfies(comparator, current, target),
    pace: {
      asOf,
      currentToDate,
      expected: round1(expected),
      delta: round1(currentToDate - expected),
    },
  };
}
