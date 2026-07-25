import type { Comparator, GoalState, GoalStateInput } from './types';

const isLeap = (y: number): boolean =>
  (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

/** Liczba dni w roku kalendarzowym. */
export function daysInYear(year: number): number {
  return isLeap(year) ? 366 : 365;
}

/** Numer dnia w roku (1 = 1 stycznia), z daty ISO 'YYYY-MM-DD'. */
export function dayOfYear(iso: string): number {
  const d = new Date(iso + 'T00:00:00Z');
  const start = Date.UTC(d.getUTCFullYear(), 0, 1);
  return Math.floor((d.getTime() - start) / 86_400_000) + 1;
}

const inYear = (iso: string, year: number): boolean =>
  Number(iso.slice(0, 4)) === year;

const satisfies = (cmp: Comparator, current: number, target: number): boolean =>
  cmp === 'GTE' ? current >= target : current <= target;

const round1 = (n: number): number => Math.round(n * 10) / 10;

/**
 * Liczy stan celu na żywo z listy wkładów. `target` jest już liczbą
 * (rozwiązanie formuły kalendarzowej należy do warstwy wyżej).
 */
export function computeGoalState(input: GoalStateInput): GoalState {
  const { shape, comparator, target, contributions, year, asOf } = input;
  const inRange = contributions.filter((x) => inYear(x.eventDate, year));

  if (shape === 'THRESHOLD') {
    if (inRange.length === 0) {
      return { target, current: null, achieved: false, pace: null };
    }
    const vals = inRange.map((x) => x.value);
    const current = comparator === 'GTE' ? Math.max(...vals) : Math.min(...vals);
    return {
      target,
      current,
      achieved: satisfies(comparator, current, target),
      pace: null,
    };
  }

  // CUMULATIVE — suma roczna + tempo
  const current = inRange.reduce((s, x) => s + x.value, 0);
  const currentToDate = inRange
    .filter((x) => x.eventDate <= asOf)
    .reduce((s, x) => s + x.value, 0);

  const asOfYear = Number(asOf.slice(0, 4));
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
