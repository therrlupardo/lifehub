import {
  EVERY_DAY_MASK,
  isReminderDue,
  isValidReminderHour,
  isValidWeekdayMask,
  maskOfWeekdays,
  reminderSlotAt,
  reminderTargetPath,
  weekdaysOfMask,
} from './reminder-schedule';
import { polishDayRange } from '../polish-calendar';

const HOUR_MS = 3600_000;

const MONDAY = 0;
const SATURDAY = 5;
const SUNDAY = 6;

describe('weekday mask', () => {
  it('stores ISO weekday n in bit n', () => {
    expect(maskOfWeekdays([MONDAY])).toBe(0b1);
    expect(maskOfWeekdays([SUNDAY])).toBe(0b1000000);
    expect(maskOfWeekdays([0, 1, 2, 3, 4, 5, 6])).toBe(EVERY_DAY_MASK);
  });

  it('round-trips through weekdaysOfMask', () => {
    expect(weekdaysOfMask(maskOfWeekdays([SUNDAY, MONDAY, 2]))).toEqual([
      MONDAY,
      2,
      SUNDAY,
    ]);
    expect(weekdaysOfMask(EVERY_DAY_MASK)).toHaveLength(7);
  });

  it('tests membership', () => {
    const weekend = maskOfWeekdays([SATURDAY, SUNDAY]);
    expect(weekdaysOfMask(weekend)).toEqual([SATURDAY, SUNDAY]);
    expect(weekdaysOfMask(weekend)).not.toContain(MONDAY);
  });

  it('accepts only non-empty masks within the week', () => {
    expect(isValidWeekdayMask(1)).toBe(true);
    expect(isValidWeekdayMask(EVERY_DAY_MASK)).toBe(true);
    expect(isValidWeekdayMask(0)).toBe(false);
    expect(isValidWeekdayMask(128)).toBe(false);
    expect(isValidWeekdayMask(1.5)).toBe(false);
    expect(isValidWeekdayMask('1')).toBe(false);
  });

  it('accepts only full hours 0–23', () => {
    expect(isValidReminderHour(0)).toBe(true);
    expect(isValidReminderHour(23)).toBe(true);
    expect(isValidReminderHour(24)).toBe(false);
    expect(isValidReminderHour(-1)).toBe(false);
    expect(isValidReminderHour(8.5)).toBe(false);
    expect(isValidReminderHour(null)).toBe(false);
  });
});

describe('reminderSlotAt', () => {
  it('maps a winter tick to the Polish hour and weekday (UTC+1)', () => {
    // Monday 9 Nov 2026, 07:00 UTC = 08:00 in Warsaw.
    expect(reminderSlotAt(new Date('2026-11-09T07:00:00Z'))).toEqual({
      weekday: MONDAY,
      hours: [8],
    });
  });

  it('maps a summer tick to the Polish hour (UTC+2)', () => {
    // Sunday 5 Jul 2026, 06:00 UTC = 08:00 in Warsaw.
    expect(reminderSlotAt(new Date('2026-07-05T06:00:00Z'))).toEqual({
      weekday: SUNDAY,
      hours: [8],
    });
  });

  it('uses the Polish weekday, not the UTC one, around midnight', () => {
    // Sunday 23:00 UTC is already Monday 00:00 in Warsaw.
    expect(reminderSlotAt(new Date('2026-11-08T23:00:00Z'))).toEqual({
      weekday: MONDAY,
      hours: [0],
    });
  });

  it('rounds a slightly early or late timer to the nearest full hour', () => {
    expect(reminderSlotAt(new Date('2026-11-09T06:59:59.900Z')).hours).toEqual([
      8,
    ]);
    expect(reminderSlotAt(new Date('2026-11-09T07:00:02.000Z')).hours).toEqual([
      8,
    ]);
  });

  it('sends the skipped 02:00 together with 03:00 on spring-forward day', () => {
    // 29 Mar 2026: 01:00 UTC is 03:00 CEST; 02:00 local never happens.
    expect(reminderSlotAt(new Date('2026-03-29T01:00:00Z'))).toEqual({
      weekday: SUNDAY,
      hours: [2, 3],
    });
    expect(reminderSlotAt(new Date('2026-03-29T00:00:00Z')).hours).toEqual([1]);
    expect(reminderSlotAt(new Date('2026-03-29T02:00:00Z')).hours).toEqual([4]);
  });

  it('sends the repeated 02:00 only once on fall-back day', () => {
    // 25 Oct 2026: 00:00 UTC is 02:00 CEST, 01:00 UTC is 02:00 CET again.
    expect(reminderSlotAt(new Date('2026-10-25T00:00:00Z')).hours).toEqual([2]);
    expect(reminderSlotAt(new Date('2026-10-25T01:00:00Z'))).toEqual({
      weekday: SUNDAY,
      hours: [],
    });
    expect(reminderSlotAt(new Date('2026-10-25T02:00:00Z')).hours).toEqual([3]);
  });

  it('covers every Polish hour of a day exactly once, DST days included', () => {
    for (const day of ['2026-03-29', '2026-10-25', '2026-11-09']) {
      const { start, end } = polishDayRange(day, day);
      const sent: number[] = [];
      for (let tick = start.getTime(); tick < end.getTime(); tick += HOUR_MS) {
        sent.push(...reminderSlotAt(new Date(tick)).hours);
      }
      expect(sent).toEqual(Array.from({ length: 24 }, (_, hour) => hour));
    }
  });
});

describe('isReminderDue', () => {
  const slot = { weekday: MONDAY, hours: [8] };
  const rule = { daysOfWeek: EVERY_DAY_MASK, hour: 8, enabled: true };

  it('is due for an enabled rule matching weekday and hour', () => {
    expect(isReminderDue(rule, slot)).toBe(true);
  });

  it('is not due when disabled, on another hour or another weekday', () => {
    expect(isReminderDue({ ...rule, enabled: false }, slot)).toBe(false);
    expect(isReminderDue({ ...rule, hour: 9 }, slot)).toBe(false);
    expect(
      isReminderDue({ ...rule, daysOfWeek: maskOfWeekdays([SUNDAY]) }, slot),
    ).toBe(false);
  });

  it('matches every hour a DST slot covers', () => {
    const springSlot = { weekday: SUNDAY, hours: [2, 3] };
    expect(isReminderDue({ ...rule, hour: 2 }, springSlot)).toBe(true);
    expect(isReminderDue({ ...rule, hour: 3 }, springSlot)).toBe(true);
    expect(
      isReminderDue({ ...rule, hour: 2 }, { weekday: SUNDAY, hours: [] }),
    ).toBe(false);
  });
});

describe('reminderTargetPath', () => {
  it("points at the routine's session-start screen", () => {
    expect(reminderTargetPath('r-1')).toBe('/training/routines/r-1');
  });
});
