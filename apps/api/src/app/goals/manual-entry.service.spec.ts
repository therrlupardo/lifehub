import { PrismaService } from '@lifehub/database';
import { ManualEntryService } from './manual-entry.service';

describe('ManualEntryService', () => {
  it('zapisuje wpis ręczny scoped userId i goalId', async () => {
    const created = { id: 'm1' };
    const create = jest.fn().mockResolvedValue(created);
    const prisma = { manualEntry: { create } } as unknown as PrismaService;
    const service = new ManualEntryService(prisma);

    const result = await service.create('u1', 'g1', {
      eventDate: '2026-05-01',
      value: 1,
      note: 'medytacja',
    });

    expect(result).toBe(created);
    expect(create).toHaveBeenCalledWith({
      data: {
        userId: 'u1',
        goalId: 'g1',
        eventDate: new Date('2026-05-01T00:00:00.000Z'),
        value: 1,
        note: 'medytacja',
      },
    });
  });
});
