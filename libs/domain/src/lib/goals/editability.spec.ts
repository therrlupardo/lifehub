import {
  creatableGoalYears,
  goalCalendarDay,
  goalEditability,
  goalYearOf,
} from './editability';

describe('goalEditability', () => {
  it('is OPEN during the goal year', () => {
    expect(goalEditability(2026, new Date('2026-06-15T12:00:00Z'))).toBe(
      'OPEN',
    );
  });

  it('is OPEN for a future year', () => {
    expect(goalEditability(2027, new Date('2026-12-01T12:00:00Z'))).toBe(
      'OPEN',
    );
  });

  it('is GRACE on 1 January of the following year in Polish time', () => {
    // 23:30 UTC on 31.12 is already 00:30 on 1.01 in Warsaw.
    expect(goalEditability(2026, new Date('2026-12-31T23:30:00Z'))).toBe(
      'GRACE',
    );
  });

  it('is GRACE through 31 January inclusive', () => {
    expect(goalEditability(2026, new Date('2027-01-31T22:30:00Z'))).toBe(
      'GRACE',
    );
  });

  it('is FROZEN from 1 February', () => {
    // 23:30 UTC on 31.01 is 00:30 on 1.02 in Warsaw.
    expect(goalEditability(2026, new Date('2027-01-31T23:30:00Z'))).toBe(
      'FROZEN',
    );
  });

  it('is FROZEN for goals two or more years back', () => {
    expect(goalEditability(2025, new Date('2027-01-10T12:00:00Z'))).toBe(
      'FROZEN',
    );
  });
});

describe('creatableGoalYears', () => {
  it('offers the current and the next year', () => {
    expect(creatableGoalYears(new Date('2026-10-05T12:00:00Z'))).toEqual([
      2026, 2027,
    ]);
  });
});

describe('goalYearOf', () => {
  it('reads the year in Polish time', () => {
    expect(goalYearOf(new Date('2026-12-31T23:30:00Z'))).toBe(2027);
  });
});

describe('goalCalendarDay', () => {
  it('keeps the Polish calendar day just after midnight', () => {
    expect(goalCalendarDay(new Date('2025-12-31T23:30:00Z'))).toEqual(
      new Date('2026-01-01T00:00:00Z'),
    );
  });

  it('keeps the day at local noon', () => {
    expect(goalCalendarDay(new Date('2026-05-10T10:00:00Z'))).toEqual(
      new Date('2026-05-10T00:00:00Z'),
    );
  });
});
