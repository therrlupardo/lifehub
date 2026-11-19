/**
 * Rytm (CONTEXT.md, #102 / #104): on which calendar days something falls —
 * shared by Przypomnienia (`NotificationRule`) and Zadania cykliczne of the
 * Plan dnia. Weekdays are ISO-ordered indexes — 0 = Monday … 6 = Sunday.
 * There is deliberately no "every N weeks".
 */

/** "Ostatni" — the last day of the month, whatever its length. */
export const LAST_DAY_OF_MONTH = 'last';

/** A day of the month: 1–31 or the last one. */
export type MonthDay = number | typeof LAST_DAY_OF_MONTH;

/** Codziennie / wybrane dni tygodnia / wybrane dni miesiąca. */
export type Rhythm =
  | { type: 'daily' }
  | { type: 'weekdays'; weekdays: number[] }
  | { type: 'monthDays'; days: MonthDay[] };

const WEEKDAY_COUNT = 7;
const MAX_MONTH_DAY = 31;

// region validation

function isIntegerBetween(value: unknown, min: number, max: number): boolean {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= min &&
    value <= max
  );
}

/** A non-empty array of distinct items, each accepted by `isItem`. */
function isDistinctNonEmptyList(
  value: unknown,
  isItem: (item: unknown) => boolean,
): value is unknown[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every(isItem) &&
    new Set(value).size === value.length
  );
}

function isWeekday(value: unknown): boolean {
  return isIntegerBetween(value, 0, WEEKDAY_COUNT - 1);
}

function isMonthDay(value: unknown): boolean {
  return (
    value === LAST_DAY_OF_MONTH || isIntegerBetween(value, 1, MAX_MONTH_DAY)
  );
}

/**
 * True for a well-formed Rytm: a known `type`, no extra fields, and a
 * non-empty list of distinct weekdays (0–6) or month days (1–31, `'last'`).
 */
export function isValidRhythm(value: unknown): value is Rhythm {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const rhythm = value as Record<string, unknown>;
  const fields = Object.keys(rhythm);
  switch (rhythm['type']) {
    case 'daily':
      return fields.length === 1;
    case 'weekdays':
      return (
        fields.length === 2 &&
        isDistinctNonEmptyList(rhythm['weekdays'], isWeekday)
      );
    case 'monthDays':
      return (
        fields.length === 2 &&
        isDistinctNonEmptyList(rhythm['days'], isMonthDay)
      );
    default:
      return false;
  }
}

// endregion

// region calendar matching

/** ISO weekday index (0 = Monday) of a calendar day `YYYY-MM-DD`. */
function weekdayOfDay(year: number, month: number, day: number): number {
  return (
    (new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % WEEKDAY_COUNT
  );
}

/** Number of days in `month` (1–12) of `year`. */
function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * True when a month-days Rytm hits `day` of a month that has `lastDay` days.
 * A chosen day the month doesn't have (29–31 in a shorter month) falls on the
 * month's last day, so "31" means "the 31st, or the last day if earlier".
 */
function monthDaysInclude(
  days: readonly MonthDay[],
  day: number,
  lastDay: number,
): boolean {
  return days.some((monthDay) =>
    monthDay === LAST_DAY_OF_MONTH
      ? day === lastDay
      : Math.min(monthDay, lastDay) === day,
  );
}

/** True when `rhythm` covers the calendar day `day` (`YYYY-MM-DD`). */
export function rhythmIncludesDay(rhythm: Rhythm, day: string): boolean {
  const [year, month, date] = day.split('-').map(Number);
  switch (rhythm.type) {
    case 'daily':
      return true;
    case 'weekdays':
      return rhythm.weekdays.includes(weekdayOfDay(year, month, date));
    case 'monthDays':
      return monthDaysInclude(rhythm.days, date, daysInMonth(year, month));
  }
}

// endregion
