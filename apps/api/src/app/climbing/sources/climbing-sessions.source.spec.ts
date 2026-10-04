import { Discipline, PrismaService } from '@lifehub/database';
import { ClimbingSessionsSource } from './climbing-sessions.source';

describe('ClimbingSessionsSource', () => {
  it('emits one contribution per session, scoped by userId', async () => {
    const may = new Date('2026-05-01T18:30:00+02:00');
    const june = new Date('2026-06-02T17:00:00+02:00');
    const findMany = jest.fn().mockResolvedValue([
      { id: 's1', date: may },
      { id: 's2', date: june },
    ]);
    const prisma = {
      climbingSession: { findMany },
    } as unknown as PrismaService;
    const source = new ClimbingSessionsSource(prisma);

    const contribs = await source.emit({
      userId: 'u1',
      goalId: 'g1',
      year: 2026,
      params: {},
    });

    expect(source.key).toBe('climbing.sessions');
    expect(findMany).toHaveBeenCalledWith({
      where: { userId: 'u1' },
      select: { id: true, date: true },
    });
    expect(contribs).toEqual([
      { eventDate: may, value: 1, ref: 's1', sessionId: 's1' },
      { eventDate: june, value: 1, ref: 's2', sessionId: 's2' },
    ]);
  });

  it('filters by discipline on the session or any block — a combined session matches both (#67)', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const prisma = {
      climbingSession: { findMany },
    } as unknown as PrismaService;
    const source = new ClimbingSessionsSource(prisma);

    await source.emit({
      userId: 'u1',
      goalId: 'g1',
      year: 2026,
      params: { discipline: Discipline.ROPE },
    });

    expect(findMany).toHaveBeenCalledWith({
      where: {
        userId: 'u1',
        OR: [
          { discipline: Discipline.ROPE },
          { blocks: { some: { discipline: Discipline.ROPE } } },
        ],
      },
      select: { id: true, date: true },
    });
  });

  it('ignores an invalid discipline param', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const prisma = {
      climbingSession: { findMany },
    } as unknown as PrismaService;
    const source = new ClimbingSessionsSource(prisma);

    await source.emit({
      userId: 'u1',
      goalId: 'g1',
      year: 2026,
      params: { discipline: 'NONSENSE' },
    });

    expect(findMany).toHaveBeenCalledWith({
      where: { userId: 'u1' },
      select: { id: true, date: true },
    });
  });
});
