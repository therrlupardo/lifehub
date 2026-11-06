import { convertToParamMap } from '@angular/router';
import {
  calendarDayAsLocalDate,
  historyRangeLabel,
  historyRangePresets,
  localDateAsCalendarDay,
  parseHistoryRange,
} from './history-range';

describe('history day filter helpers (#95)', () => {
  it('parses from/to, a lone bound as one day, and nothing as null', () => {
    expect(
      parseHistoryRange(
        convertToParamMap({ from: '2026-03-01', to: '2026-03-31' }),
      ),
    ).toEqual({ from: '2026-03-01', to: '2026-03-31' });
    expect(parseHistoryRange(convertToParamMap({ to: '2026-03-05' }))).toEqual({
      from: '2026-03-05',
      to: '2026-03-05',
    });
    expect(parseHistoryRange(convertToParamMap({}))).toBeNull();
  });

  it('rejects malformed or reversed ranges with a warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(
      parseHistoryRange(convertToParamMap({ from: '2026-02-30' })),
    ).toBeNull();
    expect(
      parseHistoryRange(
        convertToParamMap({ from: '2026-04-01', to: '2026-03-01' }),
      ),
    ).toBeNull();
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });

  it('round-trips the picker date and the calendar day', () => {
    const date = calendarDayAsLocalDate('2026-03-29');
    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([
      2026, 2, 29,
    ]);
    expect(localDateAsCalendarDay(date)).toBe('2026-03-29');
  });

  it('labels a single day, a same-year and a cross-year range in Polish', () => {
    expect(historyRangeLabel({ from: '2026-03-05', to: '2026-03-05' })).toBe(
      '5 marca 2026',
    );
    expect(historyRangeLabel({ from: '2026-03-01', to: '2026-11-06' })).toBe(
      '1 marca – 6 listopada 2026',
    );
    expect(historyRangeLabel({ from: '2025-12-20', to: '2026-01-10' })).toBe(
      '20 grudnia 2025 – 10 stycznia 2026',
    );
  });

  it('builds presets ending today in Polish time', () => {
    // 23:30 UTC on 31.12 is already 1.01 in Warsaw.
    const presets = historyRangePresets(new Date('2026-12-31T23:30:00Z'));
    expect(presets.map((preset) => preset.range)).toEqual([
      { from: '2027-01-01', to: '2027-01-01' },
      { from: '2026-10-02', to: '2027-01-01' },
      { from: '2027-01-01', to: '2027-01-01' },
    ]);
    expect(
      historyRangePresets(new Date('2026-11-06T10:00:00Z')).map(
        (preset) => preset.range,
      ),
    ).toEqual([
      { from: '2026-11-01', to: '2026-11-06' },
      { from: '2026-08-07', to: '2026-11-06' },
      { from: '2026-01-01', to: '2026-11-06' },
    ]);
  });
});
