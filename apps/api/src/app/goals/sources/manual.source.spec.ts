import { PrismaService } from '@lifehub/database';
import { ManualSource } from './manual.source';

describe('ManualSource', () => {
  it('reads manual entries scoped by userId+goalId and maps them to contributions', async () => {
    const may = new Date('2026-05-01T10:30:00+02:00');
    const june = new Date('2026-06-02T08:00:00+02:00');
    const findMany = jest.fn().mockResolvedValue([
      { id: 'm1', eventDate: may, value: 1 },
      { id: 'm2', eventDate: june, value: 2 },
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
    // eventDate is passed through as the full Date, never stringified.
    expect(contribs).toEqual([
      { eventDate: may, value: 1, ref: 'm1' },
      { eventDate: june, value: 2, ref: 'm2' },
    ]);
  });
});
