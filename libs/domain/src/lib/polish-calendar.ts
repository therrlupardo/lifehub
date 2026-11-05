/** The app's calendar is Polish time — goal years, chart periods etc. */
const POLISH_TIME_ZONE = 'Europe/Warsaw';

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
