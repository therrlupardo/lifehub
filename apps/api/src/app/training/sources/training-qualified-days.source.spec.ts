import type { QualifiedDay } from '@lifehub/domain';
import type { QualifiedDaysReader } from '../qualified-days.reader';
import { TrainingQualifiedDaysSource } from './training-qualified-days.source';

const qualified = (day: string): QualifiedDay => ({
  day,
  firstStartedAt: new Date(`${day}T08:00:00+01:00`),
});

const context = (params: Record<string, unknown> = {}) => ({
  userId: 'u1',
  goalId: 'g1',
  year: 2026,
  params,
});

const buildSource = (days: QualifiedDay[], now: Date) => {
  const read = jest.fn().mockResolvedValue(days);
  const source = new TrainingQualifiedDaysSource({
    read,
  } as unknown as QualifiedDaysReader);
  jest.spyOn(source, 'now').mockReturnValue(now);
  return { source, read };
};

describe('TrainingQualifiedDaysSource', () => {
  const now = new Date('2026-01-11T12:00:00+01:00');

  it('emits one contribution per qualified day up to today', async () => {
    const { source, read } = buildSource(
      [
        qualified('2026-01-02'),
        qualified('2026-01-10'),
        qualified('2026-01-12'),
      ],
      now,
    );

    const contributions = await source.emit(context({ type: 'stretching' }));

    expect(source.key).toBe('training.qualifiedDays');
    expect(read).toHaveBeenCalledWith('u1', 'stretching');
    expect(contributions).toEqual([
      {
        eventDate: qualified('2026-01-02').firstStartedAt,
        value: 1,
        ref: '2026-01-02',
      },
      {
        eventDate: qualified('2026-01-10').firstStartedAt,
        value: 1,
        ref: '2026-01-10',
      },
    ]);
  });

  it('defaults to stretching and falls back on an invalid type', async () => {
    const { source, read } = buildSource([], now);

    await source.emit(context());
    await source.emit(context({ type: 'yoga' }));

    expect(read).toHaveBeenNthCalledWith(1, 'u1', 'stretching');
    expect(read).toHaveBeenNthCalledWith(2, 'u1', 'stretching');
  });

  it('measures another training type when asked', async () => {
    const { source, read } = buildSource([], now);

    await source.emit(context({ type: 'hangboard' }));

    expect(read).toHaveBeenCalledWith('u1', 'hangboard');
  });

  it('gives the calendar days elapsed — today only once it is qualified', async () => {
    const notYet = buildSource([qualified('2026-01-10')], now).source;
    const doneToday = buildSource([qualified('2026-01-11')], now).source;

    await expect(notYet.qualifyingDays(context())).resolves.toBe(10);
    await expect(doneToday.qualifyingDays(context())).resolves.toBe(11);
  });

  it('gives the whole year for a past goal year', async () => {
    const { source } = buildSource([], new Date('2027-01-10T12:00:00+01:00'));

    await expect(source.qualifyingDays(context())).resolves.toBe(365);
  });
});
