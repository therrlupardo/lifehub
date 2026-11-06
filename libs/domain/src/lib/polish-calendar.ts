/** The app's calendar is Polish time — goal years, chart periods etc. */
const POLISH_TIME_ZONE = 'Europe/Warsaw';

const CALENDAR_DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

const POLISH_WALL_CLOCK_FORMAT = new Intl.DateTimeFormat('en-CA', {
  timeZone: POLISH_TIME_ZONE,
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
  hourCycle: 'h23',
});

/** Calendar year, month (1–12) and day of `moment` as seen in Polish time. */
export function polishCalendarDate(moment: Date): {
  year: number;
  month: number;
  day: number;
} {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: POLISH_TIME_ZONE,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(moment);
  const read = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find((part) => part.type === type)?.value);
  return { year: read('year'), month: read('month'), day: read('day') };
}

/** True for an existing calendar day written as `YYYY-MM-DD`. */
export function isCalendarDay(value: string): boolean {
  const match = CALENDAR_DAY_PATTERN.exec(value ?? '');
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

/**
 * The moments bounding Polish calendar days `from`…`to` (`YYYY-MM-DD`, both
 * inclusive): `start` is midnight of `from`, `end` (exclusive) midnight of the
 * day after `to`, both in Polish time.
 */
export function polishDayRange(
  from: string,
  to: string,
): { start: Date; end: Date } {
  return { start: polishMidnight(from, 0), end: polishMidnight(to, 1) };
}

/** Midnight in Polish time of `day` shifted by `dayOffset` days. */
function polishMidnight(day: string, dayOffset: number): Date {
  const [year, month, date] = day.split('-').map(Number);
  const wallClock = Date.UTC(year, month - 1, date + dayOffset);
  // Re-read the offset at the first guess: DST switches happen at 02:00/03:00,
  // so midnight itself is never skipped or repeated.
  const guess = wallClock - polishOffsetMs(new Date(wallClock));
  return new Date(wallClock - polishOffsetMs(new Date(guess)));
}

/** How far Polish wall-clock time is ahead of UTC at `moment`, in ms. */
function polishOffsetMs(moment: Date): number {
  const parts = POLISH_WALL_CLOCK_FORMAT.formatToParts(moment);
  const read = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find((part) => part.type === type)?.value);
  const wallClockAsUtc = Date.UTC(
    read('year'),
    read('month') - 1,
    read('day'),
    read('hour'),
    read('minute'),
    read('second'),
  );
  return wallClockAsUtc - Math.floor(moment.getTime() / 1000) * 1000;
}
