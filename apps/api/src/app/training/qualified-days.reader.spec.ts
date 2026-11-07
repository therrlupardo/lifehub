import { PrismaService } from '@lifehub/database';
import { QualifiedDaysReader } from './qualified-days.reader';

const routine = { items: [{ id: 'i1' }, { id: 'i2' }] };

describe('QualifiedDaysReader', () => {
  it('reads one qualified day per Polish day from complete sessions of the type', async () => {
    const morning = new Date('2026-05-02T07:00:00+02:00');
    const findMany = jest.fn().mockResolvedValue([
      { startedAt: morning, itemsDone: ['i1', 'i2'], routine },
      {
        startedAt: new Date('2026-05-02T19:00:00+02:00'),
        itemsDone: ['i2', 'i1'],
        routine,
      },
      // Partial session — does not qualify the day.
      {
        startedAt: new Date('2026-05-03T07:00:00+02:00'),
        itemsDone: ['i1'],
        routine,
      },
    ]);
    const prisma = {
      trainingSession: { findMany },
    } as unknown as PrismaService;

    const days = await new QualifiedDaysReader(prisma).read('u1', 'stretching');

    expect(findMany).toHaveBeenCalledWith({
      where: { userId: 'u1', routine: { type: 'stretching' } },
      select: {
        startedAt: true,
        itemsDone: true,
        routine: { select: { items: { select: { id: true } } } },
      },
    });
    expect(days).toEqual([{ day: '2026-05-02', firstStartedAt: morning }]);
  });

  it('never qualifies a day with a session of an empty routine', async () => {
    const findMany = jest.fn().mockResolvedValue([
      {
        startedAt: new Date('2026-05-02T07:00:00+02:00'),
        itemsDone: [],
        routine: { items: [] },
      },
    ]);
    const prisma = {
      trainingSession: { findMany },
    } as unknown as PrismaService;

    await expect(
      new QualifiedDaysReader(prisma).read('u1', 'stretching'),
    ).resolves.toEqual([]);
  });

  it('reads complete sessions of every training type without a type', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const prisma = {
      trainingSession: { findMany },
    } as unknown as PrismaService;

    await new QualifiedDaysReader(prisma).read('u1');

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'u1' } }),
    );
  });
});
