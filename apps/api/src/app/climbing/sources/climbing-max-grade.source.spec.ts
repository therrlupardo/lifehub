import { PrismaService } from '@lifehub/database';
import { ClimbingMaxGradeSource } from './climbing-max-grade.source';

const may = new Date('2026-05-01T18:30:00+02:00');

describe('ClimbingMaxGradeSource', () => {
  it('emits one rank contribution per graded entry, pinned to the scale', async () => {
    const findMany = jest.fn().mockResolvedValue([
      {
        session: { id: 's1', date: may },
        entries: [
          { id: 'e1', grade: { rank: 6 } },
          { id: 'e2', grade: { rank: 8 } },
        ],
      },
    ]);
    const prisma = {
      sessionBlock: { findMany },
    } as unknown as PrismaService;
    const source = new ClimbingMaxGradeSource(prisma);

    const contribs = await source.emit({
      userId: 'u1',
      goalId: 'g1',
      year: 2026,
      params: { scaleId: 'scaleA' },
    });

    expect(source.key).toBe('climbing.maxGrade');
    expect(findMany).toHaveBeenCalledWith({
      where: { scaleId: 'scaleA', session: { userId: 'u1' } },
      select: {
        session: { select: { id: true, date: true } },
        entries: {
          where: { gradeId: { not: null } },
          select: { id: true, grade: { select: { rank: true } } },
        },
      },
    });
    expect(contribs).toEqual([
      { eventDate: may, value: 6, ref: 'e1', sessionId: 's1' },
      { eventDate: may, value: 8, ref: 'e2', sessionId: 's1' },
    ]);
  });

  it('returns nothing without a scaleId param', async () => {
    const findMany = jest.fn();
    const prisma = {
      sessionBlock: { findMany },
    } as unknown as PrismaService;
    const source = new ClimbingMaxGradeSource(prisma);

    const contribs = await source.emit({
      userId: 'u1',
      goalId: 'g1',
      year: 2026,
      params: {},
    });

    expect(contribs).toEqual([]);
    expect(findMany).not.toHaveBeenCalled();
  });
});
