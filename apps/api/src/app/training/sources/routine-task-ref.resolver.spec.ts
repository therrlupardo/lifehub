import { Logger } from '@nestjs/common';
import { PrismaService } from '@lifehub/database';
import { RoutineTaskRefResolver } from './routine-task-ref.resolver';

const session = (routineId: string, startedAt: string, complete = true) => ({
  routineId,
  startedAt: new Date(startedAt),
  itemsDone: complete ? ['i1'] : [],
  plannedItemIds: ['i1'],
});

const buildResolver = (routines: unknown[], sessions: unknown[] = []) => {
  const routine = {
    findMany: jest.fn().mockResolvedValue(routines),
    findFirst: jest.fn().mockResolvedValue(routines[0] ?? null),
  };
  const trainingSession = { findMany: jest.fn().mockResolvedValue(sessions) };
  return {
    resolver: new RoutineTaskRefResolver({
      routine,
      trainingSession,
    } as unknown as PrismaService),
    routine,
    trainingSession,
  };
};

describe('RoutineTaskRefResolver', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'debug').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it('reports the Polish days with a completed session of each routine', async () => {
    const { resolver } = buildResolver(
      [
        { id: 'stretch', name: 'Rozciąganie wieczorne' },
        { id: 'yoga', name: 'Joga' },
      ],
      [
        // 00:30 on the 17th in Poland.
        session('stretch', '2026-11-16T23:30:00Z'),
        session('stretch', '2026-11-16T12:00:00Z', false),
        session('yoga', '2026-11-16T12:00:00Z'),
      ],
    );

    const targets = await resolver.resolve('u1', ['stretch', 'yoga', 'gone'], {
      from: '2026-11-16',
      to: '2026-11-17',
    });

    expect(targets.get('stretch')).toEqual({
      title: 'Rozciąganie wieczorne',
      url: '/training/routines/stretch',
      doneDays: new Set(['2026-11-17']),
    });
    expect(targets.get('yoga')?.doneDays).toEqual(new Set(['2026-11-16']));
    // Deleted or archived — nothing, so the Zadanie reads as plain.
    expect(targets.has('gone')).toBe(false);
  });

  it('reads no sessions without a day range or without ids', async () => {
    const { resolver, routine, trainingSession } = buildResolver([
      { id: 'stretch', name: 'Rozciąganie wieczorne' },
    ]);

    const targets = await resolver.resolve('u1', ['stretch']);
    expect(targets.get('stretch')?.doneDays.size).toBe(0);
    expect(trainingSession.findMany).not.toHaveBeenCalled();

    routine.findMany.mockClear();
    await expect(resolver.resolve('u1', [])).resolves.toEqual(new Map());
    expect(routine.findMany).not.toHaveBeenCalled();
  });

  it('makes available only routines visible to the user', async () => {
    const visible = buildResolver([{ id: 'stretch' }]);
    await expect(visible.resolver.isAvailable('u1', 'stretch')).resolves.toBe(
      true,
    );
    expect(visible.routine.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'stretch',
        archivedAt: null,
        OR: [{ userId: null }, { userId: 'u1' }],
      },
      select: { id: true },
    });

    const hidden = buildResolver([]);
    await expect(hidden.resolver.isAvailable('u1', 'foreign')).resolves.toBe(
      false,
    );
  });
});
