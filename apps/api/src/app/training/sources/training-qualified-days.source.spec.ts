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

  it('measures every training type without a type and on an invalid one', async () => {
    const { source, read } = buildSource([], now);

    await source.emit(context());
    await source.emit(context({ type: 'yoga' }));

    expect(read).toHaveBeenNthCalledWith(1, 'u1', undefined);
    expect(read).toHaveBeenNthCalledWith(2, 'u1', undefined);
  });

  it('measures one training type when asked', async () => {
    const { source, read } = buildSource([], now);

    await source.emit(context({ type: 'hangboard' }));

    expect(read).toHaveBeenCalledWith('u1', 'hangboard');
  });

  it('gives every calendar day of the goal year, whatever today is', async () => {
    const { source } = buildSource([qualified('2026-01-10')], now);

    await expect(source.calendarDays(context())).resolves.toBe(365);
    await expect(
      source.calendarDays({ ...context(), year: 2028 }),
    ).resolves.toBe(366);
  });
});
