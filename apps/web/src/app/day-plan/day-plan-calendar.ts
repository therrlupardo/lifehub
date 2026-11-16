import { polishWallClock, shiftCalendarDay } from '@lifehub/domain';
import { WEEKDAY_SHORT_LABELS } from '../shared/rhythm-label/rhythm-labels';

// Calendar wording of the Plan dnia screens. Days are Polish calendar days
// `YYYY-MM-DD` (see `polish-calendar.ts` in @lifehub/domain); formatting reads
// them as UTC midnight so the browser's own time zone never shifts a day.

/**
 * From this Polish wall-clock hour the Kokpit offers Wieczorne planowanie for
 * an unplanned tomorrow. Earlier in the day the banner would only nag.
 */
const EVENING_FROM_HOUR = 18;

const DAY_HEADING_FORMAT = new Intl.DateTimeFormat('pl-PL', {
  timeZone: 'UTC',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

function utcMidnight(day: string): Date {
  return new Date(`${day}T00:00:00Z`);
}

/** True when `moment` is evening in Poland — time to plan tomorrow. */
export function isPolishEvening(moment: Date): boolean {
  return polishWallClock(moment).hour >= EVENING_FROM_HOUR;
}

/** Long Polish label of a day, e.g. "poniedziałek, 16 listopada". */
export function dayHeadingLabel(day: string): string {
  return DAY_HEADING_FORMAT.format(utcMidnight(day));
}

/** Day of the month, e.g. 16 for `2026-11-16`. */
export function dayOfMonth(day: string): number {
  return utcMidnight(day).getUTCDate();
}

/** The caption above a day on the axis: "dziś", "jutro", "wczoraj" or "pn".…"nd". */
export function dayAxisCaption(day: string, today: string): string {
  switch (day) {
    case today:
      return 'dziś';
    case shiftCalendarDay(today, 1):
      return 'jutro';
    case shiftCalendarDay(today, -1):
      return 'wczoraj';
    default: {
      const mondayFirstWeekday = (utcMidnight(day).getUTCDay() + 6) % 7;
      return WEEKDAY_SHORT_LABELS[mondayFirstWeekday].toLowerCase();
    }
  }
}
