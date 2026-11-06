import type { ParamMap } from '@angular/router';
import { isCalendarDay, polishCalendarDate } from '@lifehub/domain';
import type { SessionDayRange } from '../climbing.service';

// Day filter of the session history (#95): `?from=YYYY-MM-DD&to=YYYY-MM-DD`
// query params (Polish calendar days, both inclusive), the date picker's
// local-midnight `Date`s and the quick presets.

/** A quick filter above the history, relative to today. */
export interface HistoryRangePreset {
  label: string;
  range: SessionDayRange;
}

const DAY_LABEL_FORMAT = new Intl.DateTimeFormat('pl-PL', {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const DAY_MONTH_LABEL_FORMAT = new Intl.DateTimeFormat('pl-PL', {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'long',
});

/** `YYYY-MM-DD` of a calendar date given as year, month (1–12) and day. */
function calendarDay(year: number, month: number, day: number): string {
  // Date.UTC normalizes overflow (e.g. month 0 → December of the year before).
  const normalized = new Date(Date.UTC(year, month - 1, day));
  return normalized.toISOString().slice(0, 10);
}

/** The filter in the query params, or null when absent or invalid. */
export function parseHistoryRange(params: ParamMap): SessionDayRange | null {
  const from = params.get('from');
  const to = params.get('to');
  if (!from && !to) return null;
  // A lone bound is a single day.
  const range = { from: from ?? to ?? '', to: to ?? from ?? '' };
  if (
    !isCalendarDay(range.from) ||
    !isCalendarDay(range.to) ||
    range.from > range.to
  ) {
    console.warn(`[history] ignoring invalid day filter from=${from} to=${to}`);
    return null;
  }
  return range;
}

/** The picker's local-midnight `Date` of a `YYYY-MM-DD` day. */
export function calendarDayAsLocalDate(day: string): Date {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date);
}

/** `YYYY-MM-DD` of the local calendar day the picker selected. */
export function localDateAsCalendarDay(date: Date): string {
  return calendarDay(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

/** Polish label of a range, e.g. "5 marca 2026" or "1 marca – 6 listopada 2026". */
export function historyRangeLabel({ from, to }: SessionDayRange): string {
  const fromDate = new Date(`${from}T00:00:00Z`);
  const toDate = new Date(`${to}T00:00:00Z`);
  if (from === to) return DAY_LABEL_FORMAT.format(fromDate);
  const fromLabel =
    from.slice(0, 4) === to.slice(0, 4)
      ? DAY_MONTH_LABEL_FORMAT.format(fromDate)
      : DAY_LABEL_FORMAT.format(fromDate);
  return `${fromLabel} – ${DAY_LABEL_FORMAT.format(toDate)}`;
}

/** "Ten miesiąc", "Ostatnie 3 miesiące" and "Ten rok", each ending today. */
export function historyRangePresets(now: Date): HistoryRangePreset[] {
  const { year, month, day } = polishCalendarDate(now);
  const today = calendarDay(year, month, day);
  return [
    {
      label: 'Ten miesiąc',
      range: { from: calendarDay(year, month, 1), to: today },
    },
    {
      label: 'Ostatnie 3 miesiące',
      range: { from: calendarDay(year, month - 3, day + 1), to: today },
    },
    { label: 'Ten rok', range: { from: calendarDay(year, 1, 1), to: today } },
  ];
}
