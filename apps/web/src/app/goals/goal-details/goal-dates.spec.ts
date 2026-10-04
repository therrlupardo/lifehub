import type { ContributionView } from '@lifehub/domain';
import {
  groupContributionsByDay,
  localNoonIso,
  polishDayAsLocalDate,
  polishShortDayLabel,
} from './goal-dates';

const contribution = (
  ref: string,
  eventDate: string,
  value = 1,
): ContributionView => ({
  ref,
  eventDate,
  value,
  kind: 'auto',
  label: null,
  sessionId: null,
});

describe('goal-dates', () => {
  describe('groupContributionsByDay', () => {
    it('groups by Polish calendar day, newest day and contribution first', () => {
      const days = groupContributionsByDay([
        contribution('a', '2026-03-01T09:00:00Z'),
        contribution('b', '2026-03-02T08:00:00Z'),
        contribution('c', '2026-03-01T17:00:00Z'),
      ]);

      expect(days.map((day) => day.key)).toEqual(['2026-03-02', '2026-03-01']);
      expect(days[1].contributions.map((item) => item.ref)).toEqual(['c', 'a']);
      expect(days[0].label).toBe('poniedziałek, 2 marca 2026');
    });

    it('decides the day in Polish time, not UTC', () => {
      // 23:30 UTC on 31.07 is already 01.08 in Warsaw (UTC+2).
      const days = groupContributionsByDay([
        contribution('late', '2026-07-31T23:30:00Z'),
        contribution('early', '2026-08-01T06:00:00Z'),
      ]);

      expect(days).toHaveLength(1);
      expect(days[0].key).toBe('2026-08-01');
    });

    it('returns no days for no contributions', () => {
      expect(groupContributionsByDay([])).toEqual([]);
    });
  });

  it('formats a short Polish day label', () => {
    expect(polishShortDayLabel('2026-10-05T10:00:00Z')).toBe(
      '5 października 2026',
    );
  });

  it('sends local noon of the chosen day', () => {
    const iso = localNoonIso(new Date(2026, 4, 17, 23, 59));
    const sent = new Date(iso);
    expect(iso).toBe(new Date(2026, 4, 17, 12).toISOString());
    expect(sent.getDate()).toBe(17);
    expect(sent.getHours()).toBe(12);
  });

  it('reads an entry back as the local date of its Polish day', () => {
    const day = polishDayAsLocalDate(new Date(2026, 4, 17, 12).toISOString());
    expect([day.getFullYear(), day.getMonth(), day.getDate()]).toEqual([
      2026, 4, 17,
    ]);
  });
});
