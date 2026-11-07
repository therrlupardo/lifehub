import { dayCountLabel } from './attendance-labels';

describe('attendance labels', () => {
  it('declines "dzień" for exactly one day only', () => {
    expect(dayCountLabel(0)).toBe('0 dni');
    expect(dayCountLabel(1)).toBe('1 dzień');
    expect(dayCountLabel(2)).toBe('2 dni');
    expect(dayCountLabel(37)).toBe('37 dni');
  });
});
