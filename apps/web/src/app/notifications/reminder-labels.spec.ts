import { formatRhythm } from './reminder-labels';

describe('formatRhythm', () => {
  it('names daily and the common weekday sets', () => {
    expect(formatRhythm({ type: 'daily' })).toBe('Codziennie');
    expect(
      formatRhythm({ type: 'weekdays', weekdays: [0, 1, 2, 3, 4, 5, 6] }),
    ).toBe('Codziennie');
    expect(formatRhythm({ type: 'weekdays', weekdays: [4, 3, 2, 1, 0] })).toBe(
      'Pn–Pt',
    );
    expect(formatRhythm({ type: 'weekdays', weekdays: [5, 6] })).toBe(
      'Weekend',
    );
  });

  it('lists any other set of weekdays in week order', () => {
    expect(formatRhythm({ type: 'weekdays', weekdays: [3, 1] })).toBe('Wt, Cz');
  });

  it('lists month days in order, the last one at the end', () => {
    expect(formatRhythm({ type: 'monthDays', days: ['last', 15, 1] })).toBe(
      'Co miesiąc: 1., 15., ostatni',
    );
  });
});
