import { PrismaService } from '@lifehub/database';
import { ManualEntryService } from './manual-entry.service';

describe('ManualEntryService', () => {
  it('writes a manual entry scoped by userId and goalId, preserving the time', async () => {
    const created = { id: 'm1' };
    const create = jest.fn().mockResolvedValue(created);
    const prisma = { manualEntry: { create } } as unknown as PrismaService;
    const service = new ManualEntryService(prisma);

    const result = await service.create('u1', 'g1', {
      eventDate: '2026-05-01T10:30:00+02:00',
      value: 1,
      note: 'meditation',
    });

    expect(result).toBe(created);
    // The exact incoming moment is stored — no time-clearing.
    expect(create).toHaveBeenCalledWith({
      data: {
        userId: 'u1',
        goalId: 'g1',
        eventDate: new Date('2026-05-01T10:30:00+02:00'),
        value: 1,
        note: 'meditation',
      },
    });
  });
});
