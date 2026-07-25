import { PrismaService } from '@lifehub/database';
import { ClimbingAscentsSource } from './climbing-ascents.source';

const may = new Date('2026-05-01T18:30:00+02:00');
const june = new Date('2026-06-02T17:00:00+02:00');

describe('ClimbingAscentsSource', () => {
  it('sums every histogram entry cross-scale (incl. "Specjalne") and competition tops', async () => {
    const findMany = jest.fn().mockResolvedValue([
      {
        id: 's1',
        date: may,
        entries: [
          { id: 'e1', count: 3, grade: { rank: 5 } },
          { id: 'e2', count: 2, grade: null }, // "Specjalne"
        ],
        competitionEntries: [],
      },
      {
        id: 's2',
        date: june,
        entries: [],
        competitionEntries: [
          { id: 'c1', top: true },
          { id: 'c2', top: false },
        ],
      },
    ]);
    const prisma = {
      climbingSession: { findMany },
      grade: { findUnique: jest.fn() },
    } as unknown as PrismaService;
    const source = new ClimbingAscentsSource(prisma);

    const contribs = await source.emit({
      userId: 'u1',
      goalId: 'g1',
      year: 2026,
      params: {},
    });

    expect(source.key).toBe('climbing.ascents');
    // No scale filter applied when there is no minGradeId.
    expect(findMany).toHaveBeenCalledWith({
      where: { userId: 'u1' },
      select: expect.any(Object),
    });
    expect(contribs).toEqual([
      { eventDate: may, value: 3, ref: 'e1' },
      { eventDate: may, value: 2, ref: 'e2' },
      { eventDate: june, value: 1, ref: 'c1' }, // top counts, gradeless
    ]);
  });

  it('with minGradeId, pins to the scale and skips entries below rank, "Specjalne" and comp tops', async () => {
    const findUnique = jest
      .fn()
      .mockResolvedValue({ rank: 5, scaleId: 'scaleA' });
    const findMany = jest.fn().mockResolvedValue([
      {
        id: 's1',
        date: may,
        entries: [
          { id: 'e1', count: 3, grade: { rank: 6 } }, // >= 5 → counts
          { id: 'e2', count: 4, grade: { rank: 4 } }, // < 5 → skipped
          { id: 'e3', count: 1, grade: null }, // "Specjalne" → skipped
        ],
        competitionEntries: [{ id: 'c1', top: true }], // skipped under filter
      },
    ]);
    const prisma = {
      climbingSession: { findMany },
      grade: { findUnique },
    } as unknown as PrismaService;
    const source = new ClimbingAscentsSource(prisma);

    const contribs = await source.emit({
      userId: 'u1',
      goalId: 'g1',
      year: 2026,
      params: { minGradeId: 'gradeMin' },
    });

    expect(findUnique).toHaveBeenCalledWith({
      where: { id: 'gradeMin' },
      select: { rank: true, scaleId: true },
    });
    // Query is pinned to the grade's scale.
    expect(findMany).toHaveBeenCalledWith({
      where: { userId: 'u1', scaleId: 'scaleA' },
      select: expect.any(Object),
    });
    expect(contribs).toEqual([{ eventDate: may, value: 3, ref: 'e1' }]);
  });

  it('returns nothing when minGradeId does not resolve', async () => {
    const findUnique = jest.fn().mockResolvedValue(null);
    const findMany = jest.fn();
    const prisma = {
      climbingSession: { findMany },
      grade: { findUnique },
    } as unknown as PrismaService;
    const source = new ClimbingAscentsSource(prisma);

    const contribs = await source.emit({
      userId: 'u1',
      goalId: 'g1',
      year: 2026,
      params: { minGradeId: 'ghost' },
    });

    expect(contribs).toEqual([]);
    expect(findMany).not.toHaveBeenCalled();
  });
});
