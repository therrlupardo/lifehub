import {
  isNotificationRuleDue,
  isValidNotificationTime,
  NOTIFICATION_TIMES,
  notificationSlotAt,
  reminderTargetPath,
} from './notification-schedule';
import { polishDayRange } from '../polish-calendar';

const QUARTER_MS = 15 * 60 * 1000;

describe('isValidNotificationTime', () => {
  it('accepts HH:MM on the 15-minute grid', () => {
    expect(isValidNotificationTime('00:00')).toBe(true);
    expect(isValidNotificationTime('08:15')).toBe(true);
    expect(isValidNotificationTime('23:45')).toBe(true);
  });

  it('rejects other minutes, malformed strings and non-strings', () => {
    expect(isValidNotificationTime('08:10')).toBe(false);
    expect(isValidNotificationTime('24:00')).toBe(false);
    expect(isValidNotificationTime('8:00')).toBe(false);
    expect(isValidNotificationTime('08:00:00')).toBe(false);
    expect(isValidNotificationTime(8)).toBe(false);
    expect(isValidNotificationTime(null)).toBe(false);
  });

  it('lists the whole grid', () => {
    expect(NOTIFICATION_TIMES).toHaveLength(96);
    expect(NOTIFICATION_TIMES[0]).toBe('00:00');
    expect(NOTIFICATION_TIMES[33]).toBe('08:15');
    expect(NOTIFICATION_TIMES.every(isValidNotificationTime)).toBe(true);
  });
});

describe('notificationSlotAt', () => {
  it('maps a winter tick to the Polish time and day (UTC+1)', () => {
    // Monday 9 Nov 2026, 07:15 UTC = 08:15 in Warsaw.
    expect(notificationSlotAt(new Date('2026-11-09T07:15:00Z'))).toEqual({
      day: '2026-11-09',
      times: ['08:15'],
    });
  });

  it('maps a summer tick to the Polish time (UTC+2)', () => {
    // Sunday 5 Jul 2026, 06:45 UTC = 08:45 in Warsaw.
    expect(notificationSlotAt(new Date('2026-07-05T06:45:00Z'))).toEqual({
      day: '2026-07-05',
      times: ['08:45'],
    });
  });

  it('uses the Polish day, not the UTC one, around midnight', () => {
    // Sunday 23:00 UTC is already Monday 00:00 in Warsaw.
    expect(notificationSlotAt(new Date('2026-11-08T23:00:00Z'))).toEqual({
      day: '2026-11-09',
      times: ['00:00'],
    });
  });

  it('rounds a slightly early or late timer to the nearest quarter', () => {
    expect(
      notificationSlotAt(new Date('2026-11-09T07:29:59.900Z')).times,
    ).toEqual(['08:30']);
    expect(
      notificationSlotAt(new Date('2026-11-09T07:30:02.000Z')).times,
    ).toEqual(['08:30']);
  });

  it('fires the skipped 02:00–02:45 with 03:00 on spring-forward day (last Sunday of March)', () => {
    // 29 Mar 2026: 00:45 UTC is 01:45 CET, 01:00 UTC is already 03:00 CEST.
    expect(notificationSlotAt(new Date('2026-03-29T00:45:00Z')).times).toEqual([
      '01:45',
    ]);
    expect(notificationSlotAt(new Date('2026-03-29T01:00:00Z'))).toEqual({
      day: '2026-03-29',
      times: ['02:00', '02:15', '02:30', '02:45', '03:00'],
    });
    expect(notificationSlotAt(new Date('2026-03-29T01:15:00Z')).times).toEqual([
      '03:15',
    ]);
  });

  it('fires the repeated 02:00–02:45 only once on fall-back day (last Sunday of October)', () => {
    // 25 Oct 2026: 00:00–00:45 UTC is 02:00–02:45 CEST, 01:00–01:45 UTC is
    // 02:00–02:45 CET again.
    expect(notificationSlotAt(new Date('2026-10-25T00:00:00Z')).times).toEqual([
      '02:00',
    ]);
    expect(notificationSlotAt(new Date('2026-10-25T00:45:00Z')).times).toEqual([
      '02:45',
    ]);
    for (const tick of ['01:00', '01:15', '01:30', '01:45']) {
      expect(notificationSlotAt(new Date(`2026-10-25T${tick}:00Z`))).toEqual({
        day: '2026-10-25',
        times: [],
      });
    }
    expect(notificationSlotAt(new Date('2026-10-25T02:00:00Z')).times).toEqual([
      '03:00',
    ]);
  });

  it('covers every Polish quarter of a day exactly once, DST days included', () => {
    for (const day of [
      '2026-03-29',
      '2026-10-25',
      '2026-11-09',
      '2027-03-28',
    ]) {
      const { start, end } = polishDayRange(day, day);
      const fired: string[] = [];
      for (
        let tick = start.getTime();
        tick < end.getTime();
        tick += QUARTER_MS
      ) {
        const slot = notificationSlotAt(new Date(tick));
        expect(slot.day).toBe(day);
        fired.push(...slot.times);
      }
      expect(fired).toEqual(NOTIFICATION_TIMES);
    }
  });
});

describe('isNotificationRuleDue', () => {
  const slot = { day: '2026-11-09', times: ['08:15'] }; // a Monday
  const rule = {
    rhythm: { type: 'daily' } as const,
    time: '08:15',
    enabled: true,
  };

  it('is due for an enabled rule matching time and Rytm', () => {
    expect(isNotificationRuleDue(rule, slot)).toBe(true);
    expect(
      isNotificationRuleDue(
        { ...rule, rhythm: { type: 'weekdays', weekdays: [0] } },
        slot,
      ),
    ).toBe(true);
    expect(
      isNotificationRuleDue(
        { ...rule, rhythm: { type: 'monthDays', days: [9] } },
        slot,
      ),
    ).toBe(true);
  });

  it('is not due when disabled, at another time or on another day', () => {
    expect(isNotificationRuleDue({ ...rule, enabled: false }, slot)).toBe(
      false,
    );
    expect(isNotificationRuleDue({ ...rule, time: '08:00' }, slot)).toBe(false);
    expect(
      isNotificationRuleDue(
        { ...rule, rhythm: { type: 'weekdays', weekdays: [6] } },
        slot,
      ),
    ).toBe(false);
    expect(
      isNotificationRuleDue(
        { ...rule, rhythm: { type: 'monthDays', days: ['last'] } },
        slot,
      ),
    ).toBe(false);
  });

  it('matches every time a DST slot covers', () => {
    const spring = {
      day: '2026-03-29',
      times: ['02:00', '02:15', '02:30', '02:45', '03:00'],
    };
    expect(isNotificationRuleDue({ ...rule, time: '02:30' }, spring)).toBe(
      true,
    );
    expect(isNotificationRuleDue({ ...rule, time: '03:00' }, spring)).toBe(
      true,
    );
    expect(
      isNotificationRuleDue(
        { ...rule, time: '02:30' },
        { day: '2026-10-25', times: [] },
      ),
    ).toBe(false);
  });
});

describe('reminderTargetPath', () => {
  it("points at the routine's session-start screen", () => {
    expect(reminderTargetPath('r-1')).toBe('/training/routines/r-1');
  });
});
