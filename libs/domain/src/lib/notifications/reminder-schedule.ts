import { polishWallClockHour } from '../polish-calendar';

/**
 * Reminder schedule (ticket 006): a `ReminderRule` fires at a full Polish hour
 * on the weekdays of its mask. Weekdays are ISO-ordered indexes — 0 = Monday …
 * 6 = Sunday — and the mask stores weekday `n` in bit `n`.
 */

// region weekday mask

/** Number of weekdays a mask covers. */
const WEEKDAY_COUNT = 7;

/** Mask with every weekday set — "codziennie". */
export const EVERY_DAY_MASK = (1 << WEEKDAY_COUNT) - 1;

/** True when ISO weekday `weekday` (0 = Monday) is set in `mask`. */
function isWeekdayInMask(mask: number, weekday: number): boolean {
  return (mask & (1 << weekday)) !== 0;
}

/** The ISO weekdays set in `mask`, ascending. */
export function weekdaysOfMask(mask: number): number[] {
  return Array.from({ length: WEEKDAY_COUNT }, (_, weekday) => weekday).filter(
    (weekday) => isWeekdayInMask(mask, weekday),
  );
}

/** The mask of the given ISO weekdays (duplicates are harmless). */
export function maskOfWeekdays(weekdays: readonly number[]): number {
  return weekdays.reduce((mask, weekday) => mask | (1 << weekday), 0);
}

/** A stored mask must name at least one weekday and nothing beyond Sunday. */
export function isValidWeekdayMask(mask: unknown): mask is number {
  return (
    typeof mask === 'number' &&
    Number.isInteger(mask) &&
    mask >= 1 &&
    mask <= EVERY_DAY_MASK
  );
}

/** A reminder hour is a full local hour, 0–23 (no minutes by design). */
export function isValidReminderHour(hour: unknown): hour is number {
  return (
    typeof hour === 'number' && Number.isInteger(hour) && hour >= 0 && hour < 24
  );
}

// endregion

// region hourly slot

const HOUR_MS = 60 * 60 * 1000;

/**
 * What one hourly tick is responsible for: the Polish weekday and the Polish
 * hours whose reminders it sends. Usually one hour; see {@link reminderSlotAt}
 * for the DST cases.
 */
export interface ReminderSlot {
  weekday: number;
  hours: number[];
}

/**
 * The slot of the hourly tick at `tick` (rounded to the nearest full hour, so
 * a timer firing a few ms early or late lands on the right hour). Polish
 * offsets are whole hours, so every full UTC hour is a full Polish hour.
 *
 * DST, decided by comparing with the previous full hour:
 * - spring forward (02:00 → 03:00): the 03:00 tick also sends the skipped
 *   02:00 reminders, so no rule is silently lost;
 * - fall back (03:00 → 02:00): the second 02:00 tick sends nothing, so no rule
 *   fires twice.
 */
export function reminderSlotAt(tick: Date): ReminderSlot {
  const moment = new Date(Math.round(tick.getTime() / HOUR_MS) * HOUR_MS);
  const current = polishWallClockHour(moment);
  const previous = polishWallClockHour(new Date(moment.getTime() - HOUR_MS));
  const weekday =
    (new Date(
      Date.UTC(current.year, current.month - 1, current.day),
    ).getUTCDay() +
      6) %
    WEEKDAY_COUNT;
  if (previous.hour === current.hour) {
    return { weekday, hours: [] };
  }
  const hours: number[] = [];
  for (let step = 1; step <= 24; step++) {
    const hour = (previous.hour + step) % 24;
    hours.push(hour);
    if (hour === current.hour) break;
  }
  return { weekday, hours };
}

/** The fields of a rule the schedule looks at. */
export interface ReminderTiming {
  daysOfWeek: number;
  hour: number;
  enabled: boolean;
}

/** True when an enabled rule's weekday and hour fall into `slot`. */
export function isReminderDue(
  rule: ReminderTiming,
  slot: ReminderSlot,
): boolean {
  return (
    rule.enabled &&
    slot.hours.includes(rule.hour) &&
    isWeekdayInMask(rule.daysOfWeek, slot.weekday)
  );
}

// endregion

/** Where tapping a reminder lands: the routine's session-start screen, the
 * entry point of the training player (ticket 012). */
export function reminderTargetPath(routineId: string): string {
  return `/training/routines/${encodeURIComponent(routineId)}`;
}
