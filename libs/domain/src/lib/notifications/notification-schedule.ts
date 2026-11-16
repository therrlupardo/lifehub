import { polishWallClock } from '../polish-calendar';
import { rhythmIncludesDay, type Rhythm } from './rhythm';

/**
 * Notification schedule (#104 / #118): a `NotificationRule` fires at a Polish
 * wall-clock time on the days of its Rytm. Times are `HH:MM` on a 15-minute
 * grid; the scheduler ticks every quarter of an hour.
 */

// region time of day

const SLOT_MINUTES = 15;
const SLOT_MS = SLOT_MINUTES * 60 * 1000;

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** A rule time is `HH:MM` (24 h, Polish time) on the 15-minute grid. */
export function isValidNotificationTime(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = TIME_PATTERN.exec(value);
  return match !== null && Number(match[2]) % SLOT_MINUTES === 0;
}

/** Every time of the 15-minute grid, `00:00` … `23:45`. */
export const NOTIFICATION_TIMES: readonly string[] = Array.from(
  { length: (24 * 60) / SLOT_MINUTES },
  (_, index) =>
    formatClock(
      Math.floor((index * SLOT_MINUTES) / 60),
      (index * SLOT_MINUTES) % 60,
    ),
);

function formatClock(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

// endregion

// region quarter-hour slot

/**
 * What one quarter-hour tick is responsible for: the Polish calendar day and
 * the Polish wall-clock times whose rules it fires. Usually one time; see
 * {@link notificationSlotAt} for the DST cases.
 */
export interface NotificationSlot {
  /** Polish calendar day, `YYYY-MM-DD`. */
  day: string;
  /** `HH:MM` times, ascending; empty on the repeated hour of fall-back day. */
  times: string[];
}

/** Ticks looked back at to find the latest wall-clock time already fired:
 * one hour — the size of a DST shift. */
const LOOK_BACK_TICKS = 60 / SLOT_MINUTES;

/** Polish wall-clock time of `moment`, encoded as if it were a UTC instant —
 * comparable across days, ignoring offsets. */
function wallClockValue(moment: Date): number {
  const clock = polishWallClock(moment);
  return Date.UTC(
    clock.year,
    clock.month - 1,
    clock.day,
    clock.hour,
    clock.minute,
  );
}

/** The latest wall-clock time reached by any tick up to `tick` — the clock
 * runs backwards only on fall-back day, by one hour. */
function wallClockHighWater(tick: number): number {
  let highest = -Infinity;
  for (let step = 0; step <= LOOK_BACK_TICKS; step++) {
    highest = Math.max(
      highest,
      wallClockValue(new Date(tick - step * SLOT_MS)),
    );
  }
  return highest;
}

/**
 * The slot of the quarter-hour tick at `tick` (rounded to the nearest quarter,
 * so a timer firing a few ms early or late lands on the right slot). Polish
 * offsets are whole hours, so every UTC quarter is a Polish quarter.
 *
 * A tick fires every wall-clock time after the latest one already fired, up
 * to its own — so each rule fires once a day, DST included:
 * - spring forward (02:00 → 03:00): the 03:00 tick also fires the skipped
 *   02:00–02:45 rules;
 * - fall back (03:00 → 02:00): the repeated 02:00–02:45 ticks fire nothing.
 *
 * DST switches happen at night, so every fired time belongs to `day`.
 */
export function notificationSlotAt(tick: Date): NotificationSlot {
  const moment = Math.round(tick.getTime() / SLOT_MS) * SLOT_MS;
  const current = wallClockHighWater(moment);
  const previous = wallClockHighWater(moment - SLOT_MS);
  const times: string[] = [];
  for (let time = previous + SLOT_MS; time <= current; time += SLOT_MS) {
    const clock = new Date(time);
    times.push(formatClock(clock.getUTCHours(), clock.getUTCMinutes()));
  }
  return { day: new Date(current).toISOString().slice(0, 10), times };
}

/** The fields of a rule the schedule looks at. */
export interface NotificationTiming {
  rhythm: Rhythm;
  time: string;
  enabled: boolean;
}

/** True when an enabled rule's time is in `slot` and its Rytm covers the day. */
export function isNotificationRuleDue(
  rule: NotificationTiming,
  slot: NotificationSlot,
): boolean {
  return (
    rule.enabled &&
    slot.times.includes(rule.time) &&
    rhythmIncludesDay(rule.rhythm, slot.day)
  );
}

// endregion

/** Where tapping a routine reminder lands: the routine's session-start
 * screen, the entry point of the training player (ticket 012). */
export function reminderTargetPath(routineId: string): string {
  return `/training/routines/${encodeURIComponent(routineId)}`;
}
