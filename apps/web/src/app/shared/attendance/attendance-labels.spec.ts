import {
  attendanceDaysLabel,
  attendancePercentLabel,
  dayCountLabel,
} from './attendance-labels';

describe('attendance labels', () => {
  it('declines "dzień" for exactly one day only', () => {
    expect(dayCountLabel(0)).toBe('0 dni');
    expect(dayCountLabel(1)).toBe('1 dzień');
    expect(dayCountLabel(2)).toBe('2 dni');
    expect(dayCountLabel(37)).toBe('37 dni');
  });

  it('rounds the percent down and exactly', () => {
    expect(attendancePercentLabel(312, 358)).toBe('87%');
    expect(attendancePercentLabel(57, 100)).toBe('57%');
    expect(attendancePercentLabel(949, 1000)).toBe('94%');
    expect(attendancePercentLabel(5, 5)).toBe('100%');
  });

  it('has no percent before the first counted day', () => {
    expect(attendancePercentLabel(0, 0)).toBe('—');
  });

  it('prints qualified over elapsed days', () => {
    expect(attendanceDaysLabel(312, 358)).toBe('312/358 dni');
  });
});
