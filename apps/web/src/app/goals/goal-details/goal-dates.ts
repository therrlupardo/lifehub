import type { ContributionView } from '@lifehub/domain';

// Calendar-day helpers of the goal details screen. Goal years and contribution
// days are decided in Polish time (see `goalEditability` in @lifehub/domain).

const GOAL_TIME_ZONE = 'Europe/Warsaw';

const DAY_KEY_FORMAT = new Intl.DateTimeFormat('en-CA', {
  timeZone: GOAL_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const DAY_LABEL_FORMAT = new Intl.DateTimeFormat('pl-PL', {
  timeZone: GOAL_TIME_ZONE,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const SHORT_DAY_LABEL_FORMAT = new Intl.DateTimeFormat('pl-PL', {
  timeZone: GOAL_TIME_ZONE,
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

/** Polish day without the weekday, e.g. "5 października 2026". */
export function polishShortDayLabel(iso: string): string {
  return SHORT_DAY_LABEL_FORMAT.format(new Date(iso));
}

/** One calendar day of a goal's contribution history. */
interface ContributionDay {
  /** `YYYY-MM-DD` in Polish time. */
  key: string;
  /** Polish header, e.g. "poniedziałek, 5 października 2026". */
  label: string;
  contributions: ContributionView[];
}

/** `YYYY-MM-DD` of an ISO moment as seen in Polish time. */
function polishDayKey(iso: string): string {
  return DAY_KEY_FORMAT.format(new Date(iso));
}

/**
 * Groups contributions by their Polish calendar day, newest day first and
 * newest contribution first within a day.
 */
export function groupContributionsByDay(
  contributions: readonly ContributionView[],
): ContributionDay[] {
  const newestFirst = [...contributions].sort(
    (left, right) =>
      new Date(right.eventDate).getTime() - new Date(left.eventDate).getTime(),
  );
  const days: ContributionDay[] = [];
  for (const contribution of newestFirst) {
    const key = polishDayKey(contribution.eventDate);
    const last = days[days.length - 1];
    if (last?.key === key) {
      last.contributions.push(contribution);
    } else {
      days.push({
        key,
        label: DAY_LABEL_FORMAT.format(new Date(contribution.eventDate)),
        contributions: [contribution],
      });
    }
  }
  return days;
}

/** The local-calendar `Date` (midnight) of the Polish day an ISO moment falls on. */
export function polishDayAsLocalDate(iso: string): Date {
  const [year, month, day] = polishDayKey(iso).split('-').map(Number);
  return new Date(year, month - 1, day);
}

/**
 * ISO string of local noon on the chosen calendar day — noon keeps the day
 * stable across the browser/Polish time-zone offset when the API reads it.
 */
export function localNoonIso(day: Date): string {
  return new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    12,
  ).toISOString();
}
