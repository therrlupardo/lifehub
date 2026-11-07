import { qualifiedDaysOf, trainingAttendance, trainingStreak } from './streak';

// Noon in Warsaw on the given day (summer time is irrelevant at noon).
const noonOn = (day: string): Date => new Date(`${day}T12:00:00+01:00`);

describe('qualifiedDaysOf', () => {
  it('keeps only complete sessions, one entry per Polish day, oldest first', () => {
    const evening = new Date('2026-05-02T19:00:00+02:00');
    const morning = new Date('2026-05-02T07:00:00+02:00');
    const earlier = new Date('2026-05-01T20:00:00+02:00');
    expect(
      qualifiedDaysOf([
        { startedAt: evening, complete: true },
        { startedAt: morning, complete: true },
        { startedAt: earlier, complete: true },
        { startedAt: new Date('2026-05-03T08:00:00+02:00'), complete: false },
      ]),
    ).toEqual([
      { day: '2026-05-01', firstStartedAt: earlier },
      { day: '2026-05-02', firstStartedAt: morning },
    ]);
  });

  it('dates a session by its Polish start day, not UTC', () => {
    // 00:30 in Warsaw on 1 January is still 31 December in UTC.
    const startedAt = new Date('2026-12-31T23:30:00Z');
    expect(qualifiedDaysOf([{ startedAt, complete: true }])).toEqual([
      { day: '2027-01-01', firstStartedAt: startedAt },
    ]);
  });

  it('dates a session late on the DST switch day correctly', () => {
    // 29.03.2026 23:30 Warsaw (UTC+2) = 21:30 UTC.
    const startedAt = new Date('2026-03-29T21:30:00Z');
    expect(qualifiedDaysOf([{ startedAt, complete: true }])[0].day).toBe(
      '2026-03-29',
    );
  });

  it('returns nothing for no complete sessions', () => {
    expect(
      qualifiedDaysOf([{ startedAt: noonOn('2026-05-01'), complete: false }]),
    ).toEqual([]);
  });
});

describe('trainingStreak', () => {
  it('is zero with no qualified days', () => {
    expect(trainingStreak([], noonOn('2026-05-10'))).toEqual({
      current: 0,
      longest: 0,
      doneToday: false,
      lastQualifiedDay: null,
    });
  });

  it('counts consecutive days ending today', () => {
    const streak = trainingStreak(
      ['2026-05-08', '2026-05-09', '2026-05-10'],
      noonOn('2026-05-10'),
    );
    expect(streak).toEqual({
      current: 3,
      longest: 3,
      doneToday: true,
      lastQualifiedDay: '2026-05-10',
    });
  });

  it('keeps the streak alive while today is not done yet', () => {
    const streak = trainingStreak(
      ['2026-05-08', '2026-05-09'],
      noonOn('2026-05-10'),
    );
    expect(streak.current).toBe(2);
    expect(streak.doneToday).toBe(false);
  });

  it('resets after a missed day', () => {
    const streak = trainingStreak(
      ['2026-05-06', '2026-05-07', '2026-05-08'],
      noonOn('2026-05-10'),
    );
    expect(streak.current).toBe(0);
    expect(streak.longest).toBe(3);
    expect(streak.lastQualifiedDay).toBe('2026-05-08');
  });

  it('counts only the run after a gap and tracks the longest run separately', () => {
    const streak = trainingStreak(
      [
        '2026-04-01',
        '2026-04-02',
        '2026-04-03',
        '2026-04-04',
        '2026-05-09',
        '2026-05-10',
      ],
      noonOn('2026-05-10'),
    );
    expect(streak.current).toBe(2);
    expect(streak.longest).toBe(4);
  });

  it('ignores duplicates and input order', () => {
    const streak = trainingStreak(
      ['2026-05-10', '2026-05-09', '2026-05-10', '2026-05-09'],
      noonOn('2026-05-10'),
    );
    expect(streak.current).toBe(2);
    expect(streak.longest).toBe(2);
  });

  it('runs across the year boundary', () => {
    const streak = trainingStreak(
      ['2026-12-30', '2026-12-31', '2027-01-01'],
      noonOn('2027-01-01'),
    );
    expect(streak.current).toBe(3);
  });

  it('runs across the DST switches', () => {
    const spring = trainingStreak(
      ['2026-03-28', '2026-03-29', '2026-03-30'],
      new Date('2026-03-30T12:00:00+02:00'),
    );
    const autumn = trainingStreak(
      ['2026-10-24', '2026-10-25', '2026-10-26'],
      new Date('2026-10-26T12:00:00+01:00'),
    );
    expect(spring.current).toBe(3);
    expect(autumn.current).toBe(3);
  });

  it('decides "today" in Polish time', () => {
    // 23:30 UTC on 9 May is already 10 May in Warsaw (UTC+2).
    const streak = trainingStreak(
      ['2026-05-10'],
      new Date('2026-05-09T23:30:00Z'),
    );
    expect(streak.doneToday).toBe(true);
    expect(streak.current).toBe(1);
  });

  it('ignores days after today', () => {
    const streak = trainingStreak(
      ['2026-05-10', '2026-05-11', '2026-05-12'],
      noonOn('2026-05-10'),
    );
    expect(streak.current).toBe(1);
    expect(streak.longest).toBe(1);
    expect(streak.lastQualifiedDay).toBe('2026-05-10');
  });
});

describe('trainingAttendance', () => {
  it('counts 1 January up to yesterday while today is not done yet', () => {
    // 10 February → 31 + 9 = 40 days elapsed.
    const attendance = trainingAttendance(
      ['2026-01-01', '2026-01-02', '2026-02-09'],
      2026,
      noonOn('2026-02-10'),
    );
    expect(attendance).toEqual({
      year: 2026,
      qualifiedDays: 3,
      elapsedDays: 40,
      ratio: 3 / 40,
    });
  });

  it('counts today once it is qualified', () => {
    const attendance = trainingAttendance(
      ['2026-02-10'],
      2026,
      noonOn('2026-02-10'),
    );
    expect(attendance.elapsedDays).toBe(41);
    expect(attendance.qualifiedDays).toBe(1);
  });

  it('has no ratio on 1 January before the first session', () => {
    expect(trainingAttendance([], 2026, noonOn('2026-01-01'))).toEqual({
      year: 2026,
      qualifiedDays: 0,
      elapsedDays: 0,
      ratio: null,
    });
  });

  it('is 100% on 1 January once the session is done', () => {
    const attendance = trainingAttendance(
      ['2026-01-01'],
      2026,
      noonOn('2026-01-01'),
    );
    expect(attendance.ratio).toBe(1);
  });

  it('counts every day of a past year (leap years included)', () => {
    expect(
      trainingAttendance(['2028-02-29'], 2028, noonOn('2029-03-01')),
    ).toEqual({
      year: 2028,
      qualifiedDays: 1,
      elapsedDays: 366,
      ratio: 1 / 366,
    });
    expect(trainingAttendance([], 2026, noonOn('2027-01-01')).elapsedDays).toBe(
      365,
    );
  });

  it('counts nothing of a future year', () => {
    expect(
      trainingAttendance(['2027-01-01'], 2027, noonOn('2026-12-31')),
    ).toEqual({ year: 2027, qualifiedDays: 0, elapsedDays: 0, ratio: null });
  });

  it('ignores days of other years and days after today', () => {
    const attendance = trainingAttendance(
      ['2025-12-31', '2026-03-01', '2026-03-05'],
      2026,
      noonOn('2026-03-02'),
    );
    expect(attendance.qualifiedDays).toBe(1);
    expect(attendance.elapsedDays).toBe(60);
  });

  it('decides the year boundary in Polish time', () => {
    // 23:30 UTC on 31 December is already 1 January in Warsaw.
    const attendance = trainingAttendance(
      ['2027-01-01'],
      2027,
      new Date('2026-12-31T23:30:00Z'),
    );
    expect(attendance.elapsedDays).toBe(1);
    expect(attendance.ratio).toBe(1);
  });
});
