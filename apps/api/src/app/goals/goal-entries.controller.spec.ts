import { NotFoundException } from '@nestjs/common';
import { GoalEntriesController } from './goal-entries.controller';
import type { ManualEntryService } from './manual-entry.service';
import type { GoalContributionsService } from './goal-contributions.service';

const entryView = {
  id: 'm1',
  eventDate: '2026-05-01T08:30:00.000Z',
  value: 2,
  note: null,
};
const contributionView = {
  ref: 's1',
  eventDate: '2026-05-01T16:30:00.000Z',
  value: 1,
  kind: 'auto' as const,
  label: null,
  sessionId: 's1',
};
const body = { eventDate: '2026-05-01T10:30:00+02:00', value: 2 };

const buildController = () => {
  const entries = {
    list: jest.fn().mockResolvedValue([entryView]),
    create: jest.fn().mockResolvedValue(entryView),
    update: jest.fn().mockResolvedValue(entryView),
    remove: jest.fn().mockResolvedValue(undefined),
  };
  const contributions = {
    list: jest.fn().mockResolvedValue([contributionView]),
  };
  const controller = new GoalEntriesController(
    entries as unknown as ManualEntryService,
    contributions as unknown as GoalContributionsService,
  );
  return { controller, entries, contributions };
};

describe('GoalEntriesController', () => {
  it('GET /goals/:id/entries lists the owner’s entries', async () => {
    const { controller, entries } = buildController();
    await expect(controller.listEntries('u1', 'g1')).resolves.toEqual([
      entryView,
    ]);
    expect(entries.list).toHaveBeenCalledWith('u1', 'g1');
  });

  it('POST /goals/:id/entries returns only the new id, passing "now"', async () => {
    const { controller, entries } = buildController();
    await expect(controller.addEntry('u1', 'g1', body)).resolves.toEqual({
      id: 'm1',
    });
    expect(entries.create).toHaveBeenCalledWith(
      'u1',
      'g1',
      body,
      expect.any(Date),
    );
  });

  it('PATCH /goals/:id/entries/:entryId returns the updated view', async () => {
    const { controller, entries } = buildController();
    await expect(
      controller.updateEntry('u1', 'g1', 'm1', body),
    ).resolves.toEqual(entryView);
    expect(entries.update).toHaveBeenCalledWith(
      'u1',
      'g1',
      'm1',
      body,
      expect.any(Date),
    );
  });

  it('DELETE /goals/:id/entries/:entryId removes the entry', async () => {
    const { controller, entries } = buildController();
    await expect(
      controller.removeEntry('u1', 'g1', 'm1'),
    ).resolves.toBeUndefined();
    expect(entries.remove).toHaveBeenCalledWith(
      'u1',
      'g1',
      'm1',
      expect.any(Date),
    );
  });

  it('DELETE responds 204 No Content', () => {
    const statusCode = Reflect.getMetadata(
      '__httpCode__',
      GoalEntriesController.prototype.removeEntry,
    );
    expect(statusCode).toBe(204);
  });

  it('GET /goals/:id/contributions lists the goal’s contributions', async () => {
    const { controller, contributions } = buildController();
    await expect(controller.listContributions('u1', 'g1')).resolves.toEqual([
      contributionView,
    ]);
    expect(contributions.list).toHaveBeenCalledWith('u1', 'g1');
  });

  it('propagates 404 from the service', async () => {
    const { controller, entries } = buildController();
    entries.list.mockRejectedValue(new NotFoundException());
    await expect(controller.listEntries('u2', 'g1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
