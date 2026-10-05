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
