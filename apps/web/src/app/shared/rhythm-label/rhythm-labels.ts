import { LAST_DAY_OF_MONTH, type Rhythm } from '@lifehub/domain';

// Polish wording of a Rytm (CONTEXT.md) — the one place every screen that shows
// one (Przypomnienia, Zadania cykliczne of the Plan dnia) takes it from.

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

/** Every weekday index, Monday first. */
const ALL_WEEKDAYS: readonly number[] = WEEKDAY_SHORT_LABELS.map(
  (_, weekday) => weekday,
);

const WORKDAYS_KEY = '0,1,2,3,4';
const WEEKEND_KEY = '5,6';
const EVERY_DAY_KEY = ALL_WEEKDAYS.join(',');

/** "Pn–Pt", "Weekend", "Codziennie" or a list such as "Wt, Cz". */
function formatWeekdays(weekdays: readonly number[]): string {
  const sorted = [...weekdays].sort((left, right) => left - right);
  switch (sorted.join(',')) {
    case EVERY_DAY_KEY:
      return 'Codziennie';
    case WORKDAYS_KEY:
      return 'Pn–Pt';
    case WEEKEND_KEY:
      return 'Weekend';
    default:
      return sorted.map((weekday) => WEEKDAY_SHORT_LABELS[weekday]).join(', ');
  }
}

/** "Co miesiąc: 1., 15., ostatni" — month days in order, the last at the end. */
function formatMonthDays(
  rhythm: Extract<Rhythm, { type: 'monthDays' }>,
): string {
  const numbered = rhythm.days
    .filter((day): day is number => day !== LAST_DAY_OF_MONTH)
    .sort((left, right) => left - right)
    .map((day) => `${day}.`);
  const labels = rhythm.days.includes(LAST_DAY_OF_MONTH)
    ? [...numbered, 'ostatni']
    : numbered;
  return `Co miesiąc: ${labels.join(', ')}`;
}

/** A Rytm in words: "Codziennie", "Pn–Pt", "Co miesiąc: 1., ostatni". */
export function formatRhythm(rhythm: Rhythm): string {
  switch (rhythm.type) {
    case 'daily':
      return 'Codziennie';
    case 'weekdays':
      return formatWeekdays(rhythm.weekdays);
    case 'monthDays':
      return formatMonthDays(rhythm);
  }
}
