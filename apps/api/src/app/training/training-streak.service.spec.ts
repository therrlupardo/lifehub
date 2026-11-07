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
  it('returns the live streak over every training type by default', async () => {
    const { service, read } = buildService(
      [
        qualified('2026-01-01'),
        qualified('2026-01-02'),
        qualified('2026-01-04'),
        qualified('2026-01-05'),
      ],
      new Date('2026-01-06T09:00:00+01:00'),
    );

    const view = await service.streak('u1');

    expect(read).toHaveBeenCalledWith('u1', undefined);
    expect(view).toEqual({
      type: null,
      current: 2,
      longest: 2,
      doneToday: false,
      lastQualifiedDay: '2026-01-05',
    });
  });

  it('filters to one training type when asked', async () => {
    const { service, read } = buildService(
      [qualified('2026-01-06')],
      new Date('2026-01-06T09:00:00+01:00'),
    );

    const view = await service.streak('u1', 'stretching');

    expect(read).toHaveBeenCalledWith('u1', 'stretching');
    expect(view.type).toBe('stretching');
    expect(view.doneToday).toBe(true);
  });

  it('decides today in Polish time on New Year’s night', async () => {
    const { service } = buildService(
      [qualified('2026-12-31')],
      new Date('2026-12-31T23:30:00Z'),
    );

    const view = await service.streak('u1');

    expect(view.current).toBe(1);
    expect(view.doneToday).toBe(false);
  });
});
