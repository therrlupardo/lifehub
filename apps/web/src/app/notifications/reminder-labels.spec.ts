import { EVERY_DAY_MASK, maskOfWeekdays } from '@lifehub/domain';
import { formatReminderDays, formatReminderHour } from './reminder-labels';

describe('formatReminderDays', () => {
  it('names the common masks', () => {
    expect(formatReminderDays(EVERY_DAY_MASK)).toBe('Codziennie');
    expect(formatReminderDays(maskOfWeekdays([0, 1, 2, 3, 4]))).toBe('Pn–Pt');
    expect(formatReminderDays(maskOfWeekdays([5, 6]))).toBe('Weekend');
  });

  it('lists any other set of weekdays in week order', () => {
    expect(formatReminderDays(maskOfWeekdays([3, 1]))).toBe('Wt, Cz');
  });
});

describe('formatReminderHour', () => {
  it('pads the hour to a clock face', () => {
    expect(formatReminderHour(8)).toBe('08:00');
    expect(formatReminderHour(20)).toBe('20:00');
  });
});
