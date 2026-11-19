import { isValidRhythm, rhythmIncludesDay, type Rhythm } from './rhythm';

const MONDAY = 0;
const WEDNESDAY = 2;
const SUNDAY = 6;

describe('isValidRhythm', () => {
  it('accepts the three shapes', () => {
    expect(isValidRhythm({ type: 'daily' })).toBe(true);
    expect(
      isValidRhythm({ type: 'weekdays', weekdays: [MONDAY, SUNDAY] }),
    ).toBe(true);
    expect(
      isValidRhythm({ type: 'monthDays', days: [1, 15, 31, 'last'] }),
    ).toBe(true);
  });

  it('rejects empty, duplicated or out-of-range days', () => {
    expect(isValidRhythm({ type: 'weekdays', weekdays: [] })).toBe(false);
    expect(isValidRhythm({ type: 'weekdays', weekdays: [1, 1] })).toBe(false);
    expect(isValidRhythm({ type: 'weekdays', weekdays: [7] })).toBe(false);
    expect(isValidRhythm({ type: 'weekdays', weekdays: [1.5] })).toBe(false);
    expect(isValidRhythm({ type: 'monthDays', days: [0] })).toBe(false);
    expect(isValidRhythm({ type: 'monthDays', days: [32] })).toBe(false);
    expect(isValidRhythm({ type: 'monthDays', days: ['first'] })).toBe(false);
    expect(isValidRhythm({ type: 'monthDays', days: ['last', 'last'] })).toBe(
      false,
    );
  });

  it('rejects unknown types, extra fields and non-objects', () => {
    expect(isValidRhythm({ type: 'everyNWeeks', weeks: 2 })).toBe(false);
    expect(isValidRhythm({ type: 'daily', weekdays: [1] })).toBe(false);
    expect(isValidRhythm({ type: 'monthDays', days: [1], weekdays: [1] })).toBe(
      false,
    );
    expect(isValidRhythm(null)).toBe(false);
    expect(isValidRhythm([])).toBe(false);
    expect(isValidRhythm('daily')).toBe(false);
  });
});

describe('rhythmIncludesDay', () => {
  it('daily covers every day', () => {
    expect(rhythmIncludesDay({ type: 'daily' }, '2026-02-28')).toBe(true);
  });

  it('weekdays use the ISO weekday of the calendar day', () => {
    const rhythm: Rhythm = { type: 'weekdays', weekdays: [MONDAY, WEDNESDAY] };
    expect(rhythmIncludesDay(rhythm, '2026-11-09')).toBe(true); // Monday
    expect(rhythmIncludesDay(rhythm, '2026-11-11')).toBe(true); // Wednesday
    expect(rhythmIncludesDay(rhythm, '2026-11-10')).toBe(false); // Tuesday
    expect(
      rhythmIncludesDay({ type: 'weekdays', weekdays: [SUNDAY] }, '2026-11-15'),
    ).toBe(true);
  });

  it('month days match the chosen dates', () => {
    const rhythm: Rhythm = { type: 'monthDays', days: [1, 15] };
    expect(rhythmIncludesDay(rhythm, '2026-11-01')).toBe(true);
    expect(rhythmIncludesDay(rhythm, '2026-11-15')).toBe(true);
    expect(rhythmIncludesDay(rhythm, '2026-11-16')).toBe(false);
  });

  it('"last" is the last day of every month', () => {
    const rhythm: Rhythm = { type: 'monthDays', days: ['last'] };
    expect(rhythmIncludesDay(rhythm, '2026-11-30')).toBe(true);
    expect(rhythmIncludesDay(rhythm, '2026-12-31')).toBe(true);
    expect(rhythmIncludesDay(rhythm, '2026-12-30')).toBe(false);
    expect(rhythmIncludesDay(rhythm, '2026-02-28')).toBe(true);
    expect(rhythmIncludesDay(rhythm, '2028-02-28')).toBe(false); // leap year
    expect(rhythmIncludesDay(rhythm, '2028-02-29')).toBe(true);
  });

  it('a day the month lacks (29–31) falls on its last day', () => {
    const thirtyFirst: Rhythm = { type: 'monthDays', days: [31] };
    expect(rhythmIncludesDay(thirtyFirst, '2026-11-30')).toBe(true);
    expect(rhythmIncludesDay(thirtyFirst, '2026-11-29')).toBe(false);
    expect(rhythmIncludesDay(thirtyFirst, '2026-12-31')).toBe(true);
    expect(rhythmIncludesDay(thirtyFirst, '2026-12-30')).toBe(false);
    expect(rhythmIncludesDay(thirtyFirst, '2026-02-28')).toBe(true);

    const twentyNinth: Rhythm = { type: 'monthDays', days: [29] };
    expect(rhythmIncludesDay(twentyNinth, '2026-02-28')).toBe(true);
    expect(rhythmIncludesDay(twentyNinth, '2028-02-28')).toBe(false); // leap
    expect(rhythmIncludesDay(twentyNinth, '2028-02-29')).toBe(true);
    expect(rhythmIncludesDay(twentyNinth, '2026-03-29')).toBe(true);
    expect(rhythmIncludesDay(twentyNinth, '2026-03-31')).toBe(false);
  });

  it('several month days that collapse onto the last day hit it once', () => {
    const rhythm: Rhythm = { type: 'monthDays', days: [29, 30, 31, 'last'] };
    const februaryDays = Array.from(
      { length: 28 },
      (_, index) => `2026-02-${String(index + 1).padStart(2, '0')}`,
    ).filter((day) => rhythmIncludesDay(rhythm, day));
    expect(februaryDays).toEqual(['2026-02-28']);
  });
});
