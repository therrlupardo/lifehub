import {
  EVERY_DAY_MASK,
  maskOfWeekdays,
  weekdaysOfMask,
} from '@lifehub/domain';

/** Short Polish weekday names, ISO-ordered (index 0 = Monday). */
export const WEEKDAY_SHORT_LABELS: readonly string[] = [
  'Pn',
  'Wt',
  'Śr',
  'Cz',
  'Pt',
  'So',
  'Nd',
];

const WORKDAYS_MASK = maskOfWeekdays([0, 1, 2, 3, 4]);
const WEEKEND_MASK = maskOfWeekdays([5, 6]);

/** "Codziennie", "Pn–Pt", "Weekend" or a list such as "Wt, Cz". */
export function formatReminderDays(mask: number): string {
  switch (mask) {
    case EVERY_DAY_MASK:
      return 'Codziennie';
    case WORKDAYS_MASK:
      return 'Pn–Pt';
    case WEEKEND_MASK:
      return 'Weekend';
    default:
      return weekdaysOfMask(mask)
        .map((weekday) => WEEKDAY_SHORT_LABELS[weekday])
        .join(', ');
  }
}

/** A full hour as a clock face, e.g. 8 → "08:00". */
export function formatReminderHour(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`;
}
