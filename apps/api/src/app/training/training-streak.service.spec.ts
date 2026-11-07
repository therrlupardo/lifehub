import type { QualifiedDay } from '@lifehub/domain';
import type { QualifiedDaysReader } from './qualified-days.reader';
import { TrainingStreakService } from './training-streak.service';

const qualified = (day: string): QualifiedDay => ({
  day,
  firstStartedAt: new Date(`${day}T08:00:00+01:00`),
});

const buildService = (days: QualifiedDay[], now: Date) => {
  const read = jest.fn().mockResolvedValue(days);
  const service = new TrainingStreakService({
    read,
  } as unknown as QualifiedDaysReader);
  jest.spyOn(service, 'now').mockReturnValue(now);
  return { service, read };
};

describe('TrainingStreakService', () => {
  it('returns the live streak and the current year attendance', async () => {
    const { service, read } = buildService(
      [
        qualified('2026-01-01'),
        qualified('2026-01-02'),
        qualified('2026-01-04'),
        qualified('2026-01-05'),
      ],
      new Date('2026-01-06T09:00:00+01:00'),
    );

    const view = await service.streak('u1', 'stretching');

    expect(read).toHaveBeenCalledWith('u1', 'stretching');
    expect(view).toEqual({
      type: 'stretching',
      current: 2,
      longest: 2,
      doneToday: false,
      lastQualifiedDay: '2026-01-05',
      attendance: {
        year: 2026,
        qualifiedDays: 4,
        elapsedDays: 5,
        ratio: 0.8,
      },
    });
  });

  it('reports the new year in Polish time on New Year’s night', async () => {
    const { service } = buildService(
      [qualified('2026-12-31')],
      new Date('2026-12-31T23:30:00Z'),
    );

    const view = await service.streak('u1', 'stretching');

    expect(view.current).toBe(1);
    expect(view.attendance).toEqual({
      year: 2027,
      qualifiedDays: 0,
      elapsedDays: 0,
      ratio: null,
    });
  });
});
