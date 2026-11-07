import {
  calendarDaysBetween,
  daysInCalendarYear,
  isCalendarDay,
  polishCalendarDay,
  polishDayRange,
  shiftCalendarDay,
} from './polish-calendar';

describe('isCalendarDay', () => {
  it('accepts a real YYYY-MM-DD day', () => {
    expect(isCalendarDay('2026-02-28')).toBe(true);
    expect(isCalendarDay('2028-02-29')).toBe(true);
  });

  it('rejects other formats and days that do not exist', () => {
    expect(isCalendarDay('2026-2-28')).toBe(false);
    expect(isCalendarDay('2026-02-28T00:00:00Z')).toBe(false);
    expect(isCalendarDay('2026-02-29')).toBe(false);
    expect(isCalendarDay('2026-13-01')).toBe(false);
    expect(isCalendarDay('')).toBe(false);
  });
});

describe('polishDayRange', () => {
  it('spans whole Polish days in winter time (UTC+1)', () => {
    expect(polishDayRange('2026-01-10', '2026-01-10')).toEqual({
      start: new Date('2026-01-09T23:00:00Z'),
      end: new Date('2026-01-10T23:00:00Z'),
    });
  });

  it('spans whole Polish days in summer time (UTC+2)', () => {
    expect(polishDayRange('2026-07-01', '2026-07-31')).toEqual({
      start: new Date('2026-06-30T22:00:00Z'),
      end: new Date('2026-07-31T22:00:00Z'),
    });
  });

  it('handles a range across the DST switch and a month end', () => {
    // 29.03.2026 is the spring-forward day; 31.03 rolls into April.
    expect(polishDayRange('2026-03-29', '2026-03-31')).toEqual({
      start: new Date('2026-03-28T23:00:00Z'),
      end: new Date('2026-03-31T22:00:00Z'),
    });
  });

  it('rolls the exclusive end over a year boundary', () => {
    expect(polishDayRange('2026-12-31', '2026-12-31').end).toEqual(
      new Date('2026-12-31T23:00:00Z'),
    );
  });
});

describe('polishCalendarDay', () => {
  it('reads the day in Polish time', () => {
    expect(polishCalendarDay(new Date('2026-12-31T23:30:00Z'))).toBe(
      '2027-01-01',
    );
    expect(polishCalendarDay(new Date('2026-07-05T21:59:00Z'))).toBe(
      '2026-07-05',
    );
  });
});

describe('shiftCalendarDay / calendarDaysBetween', () => {
  it('shifts across month, year and DST boundaries', () => {
    expect(shiftCalendarDay('2026-03-29', 1)).toBe('2026-03-30');
    expect(shiftCalendarDay('2026-01-01', -1)).toBe('2025-12-31');
    expect(shiftCalendarDay('2028-02-28', 1)).toBe('2028-02-29');
  });

  it('counts whole days between two days', () => {
    expect(calendarDaysBetween('2026-03-28', '2026-03-30')).toBe(2);
    expect(calendarDaysBetween('2026-10-24', '2026-10-26')).toBe(2);
    expect(calendarDaysBetween('2026-01-01', '2026-12-31')).toBe(364);
    expect(calendarDaysBetween('2026-01-02', '2026-01-01')).toBe(-1);
  });
});

describe('daysInCalendarYear', () => {
  it('has 365 days, 366 in a leap year', () => {
    expect(daysInCalendarYear(2026)).toBe(365);
    expect(daysInCalendarYear(2028)).toBe(366);
    expect(daysInCalendarYear(2100)).toBe(365);
    expect(daysInCalendarYear(2000)).toBe(366);
  });
});
