import { PrismaService } from '@lifehub/database';
import { ManualSource } from './manual.source';

describe('ManualSource', () => {
  it('czyta wpisy ręczne scoped userId+goalId i mapuje na wkłady', async () => {
    const findMany = jest.fn().mockResolvedValue([
      { id: 'm1', eventDate: new Date('2026-05-01T00:00:00Z'), value: 1 },
      { id: 'm2', eventDate: new Date('2026-06-02T00:00:00Z'), value: 2 },
    ]);
    const prisma = { manualEntry: { findMany } } as unknown as PrismaService;
    const source = new ManualSource(prisma);

    const contribs = await source.emit({
      userId: 'u1',
      goalId: 'g1',
      year: 2026,
      params: {},
    });

    expect(source.key).toBe('manual');
    expect(findMany).toHaveBeenCalledWith({
      where: { userId: 'u1', goalId: 'g1' },
    });
    expect(contribs).toEqual([
      { eventDate: '2026-05-01', value: 1, ref: 'm1' },
      { eventDate: '2026-06-02', value: 2, ref: 'm2' },
    ]);
  });
});
