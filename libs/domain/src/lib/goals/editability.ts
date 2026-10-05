/**
 * What may still change on an annual goal, decided by its year against "now"
 * in Polish time (CONTEXT.md → "Okno uzupełnień", "Zamrożenie").
 *
 * - `OPEN` — the goal's own year (or a future one): everything is editable.
 * - `GRACE` — 1–31 January of the following year: only manual entries dated
 *   in the goal's year may be added, changed or removed, and the goal may be
 *   deleted. The definition is locked.
 * - `FROZEN` — afterwards: read-only forever.
 */
export type GoalEditability = 'OPEN' | 'GRACE' | 'FROZEN';

const GOAL_TIME_ZONE = 'Europe/Warsaw';

/** Last day-of-January (inclusive) of the grace window following the goal year. */
const GRACE_WINDOW_LAST_DAY = 31;

/** Calendar year, month (1–12) and day of `moment` as seen in Polish time. */
function polishCalendarDate(moment: Date): {
  year: number;
  month: number;
  day: number;
} {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: GOAL_TIME_ZONE,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(moment);
  const read = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find((part) => part.type === type)?.value);
  return { year: read('year'), month: read('month'), day: read('day') };
}

/** Editability of a goal for `year` at moment `now`. */
export function goalEditability(year: number, now: Date): GoalEditability {
  const today = polishCalendarDate(now);
  if (year >= today.year) return 'OPEN';
  if (
    year === today.year - 1 &&
    today.month === 1 &&
    today.day <= GRACE_WINDOW_LAST_DAY
  ) {
    return 'GRACE';
  }
  return 'FROZEN';
}

/** Years a new goal may be created for at `now`: the current and the next one. */
export function creatableGoalYears(now: Date): number[] {
  const { year } = polishCalendarDate(now);
  return [year, year + 1];
}

/** The calendar year of `moment` in Polish time — the goal year it belongs to. */
export function goalYearOf(moment: Date): number {
  return polishCalendarDate(moment).year;
}

/**
 * The Polish calendar day of `moment` as UTC midnight — the shape a date-only
 * column stores without shifting the day (an entry at 00:30 on 1 January in
 * Warsaw stays on 1 January).
 */
export function goalCalendarDay(moment: Date): Date {
  const { year, month, day } = polishCalendarDate(moment);
  return new Date(Date.UTC(year, month - 1, day));
}
