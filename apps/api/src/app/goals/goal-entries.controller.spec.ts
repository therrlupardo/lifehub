import { BadRequestException } from '@nestjs/common';
import { GoalEntriesController } from './goal-entries.controller';
import type { GoalsService } from './goals.service';
import type { ManualEntryService } from './manual-entry.service';

const buildController = (goalSourceKey: string) => {
  const goals = {
    findSourceKey: jest.fn().mockResolvedValue(goalSourceKey),
  } as unknown as GoalsService;
  const entries = {
    create: jest.fn().mockResolvedValue({ id: 'm1' }),
  } as unknown as ManualEntryService;
  return new GoalEntriesController(goals, entries);
};

describe('GoalEntriesController', () => {
  it('POST /goals/:id/entries rejects a non-manual goal', async () => {
    const controller = buildController('climbing.sessions');
    await expect(
      controller.addEntry('u1', 'g1', {
        eventDate: '2026-05-01T00:00:00Z',
        value: 1,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
