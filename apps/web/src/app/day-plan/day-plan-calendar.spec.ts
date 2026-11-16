import {
  dayAxisCaption,
  dayHeadingLabel,
  dayOfMonth,
  isPolishEvening,
} from './day-plan-calendar';

describe('day plan calendar', () => {
  it('names today, tomorrow and yesterday, other days by their weekday', () => {
    const today = '2026-11-16';

    expect(dayAxisCaption('2026-11-16', today)).toBe('dziś');
    expect(dayAxisCaption('2026-11-17', today)).toBe('jutro');
    expect(dayAxisCaption('2026-11-15', today)).toBe('wczoraj');
    expect(dayAxisCaption('2026-11-14', today)).toBe('so');
    expect(dayAxisCaption('2026-11-18', today)).toBe('śr');
    expect(dayAxisCaption('2026-11-23', today)).toBe('pn');
  });

  it('labels a day in Polish, whatever the browser time zone', () => {
    expect(dayHeadingLabel('2026-11-16')).toBe('poniedziałek, 16 listopada');
    expect(dayOfMonth('2026-03-01')).toBe(1);
  });

  it('starts the evening at 18:00 Polish time', () => {
    // 16:59 UTC = 17:59 in Warsaw (CET), 17:00 UTC = 18:00.
    expect(isPolishEvening(new Date('2026-11-16T16:59:00Z'))).toBe(false);
    expect(isPolishEvening(new Date('2026-11-16T17:00:00Z'))).toBe(true);
    // Summer time: 16:00 UTC = 18:00 CEST.
    expect(isPolishEvening(new Date('2026-07-01T16:00:00Z'))).toBe(true);
  });
});
