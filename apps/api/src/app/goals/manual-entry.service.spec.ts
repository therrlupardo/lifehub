import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '@lifehub/database';
import { ManualEntryService } from './manual-entry.service';
import type { OwnedGoal, OwnedGoalLookup } from './owned-goal.lookup';

const manualGoal: OwnedGoal = {
  id: 'g1',
  userId: 'u1',
  year: 2026,
  sourceKey: 'manual',
  params: {},
};

/** "Now" values giving a 2026 goal each editability. */
const OPEN_NOW = new Date('2026-10-05T12:00:00+02:00');
const GRACE_NOW = new Date('2027-01-15T12:00:00+01:00');
const FROZEN_NOW = new Date('2027-02-01T00:30:00+01:00');

const storedRow = {
  id: 'm1',
  userId: 'u1',
  goalId: 'g1',
  eventDate: new Date('2026-05-01T08:30:00Z'),
  value: 2,
  note: 'run',
  createdAt: new Date(),
};

const buildService = (
  goal: OwnedGoal | Error = manualGoal,
  existingEntry: unknown = storedRow,
) => {
  const manualEntry = {
    findMany: jest.fn().mockResolvedValue([storedRow]),
    findFirst: jest.fn().mockResolvedValue(existingEntry),
    create: jest.fn().mockResolvedValue(storedRow),
    update: jest.fn().mockResolvedValue(storedRow),
    delete: jest.fn().mockResolvedValue(storedRow),
  };
  const find =
    goal instanceof Error
      ? jest.fn().mockRejectedValue(goal)
      : jest.fn().mockResolvedValue(goal);
  const service = new ManualEntryService(
    { manualEntry } as unknown as PrismaService,
    { find } as unknown as OwnedGoalLookup,
  );
  return { service, manualEntry, find };
};

const validBody = {
  eventDate: '2026-05-01T10:30:00+02:00',
  value: 2,
  note: ' run ',
};

const expectedView = {
  id: 'm1',
  eventDate: '2026-05-01T08:30:00.000Z',
  value: 2,
  note: 'run',
};

describe('ManualEntryService', () => {
  describe('list', () => {
    it('returns the owner’s entries newest first as views', async () => {
      const { service, manualEntry, find } = buildService();

      await expect(service.list('u1', 'g1')).resolves.toEqual([expectedView]);
      expect(find).toHaveBeenCalledWith('u1', 'g1');
      expect(manualEntry.findMany).toHaveBeenCalledWith({
        where: { userId: 'u1', goalId: 'g1' },
        orderBy: { eventDate: 'desc' },
      });
    });

    it('is allowed even when the goal is frozen (reading never checks editability)', async () => {
      const { service } = buildService({ ...manualGoal, year: 2020 });
      await expect(service.list('u1', 'g1')).resolves.toHaveLength(1);
    });

    it('rejects a non-manual goal with 400', async () => {
      const { service } = buildService({
        ...manualGoal,
        sourceKey: 'climbing.sessions',
      });
      await expect(service.list('u1', 'g1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });
  });

  describe('create', () => {
    it('writes a validated entry scoped by userId and goalId, storing the Polish calendar day', async () => {
      const { service, manualEntry } = buildService();

      await expect(
        service.create('u1', 'g1', validBody, OPEN_NOW),
      ).resolves.toEqual(expectedView);
      expect(manualEntry.create).toHaveBeenCalledWith({
        data: {
          userId: 'u1',
          goalId: 'g1',
          eventDate: new Date('2026-05-01T00:00:00Z'),
          value: 2,
          note: 'run',
        },
      });
    });

    it('is allowed in the grace window', async () => {
      const { service, manualEntry } = buildService();
      await service.create('u1', 'g1', validBody, GRACE_NOW);
      expect(manualEntry.create).toHaveBeenCalled();
    });

    it('rejects a frozen goal with 409', async () => {
      const { service, manualEntry } = buildService();
      await expect(
        service.create('u1', 'g1', validBody, FROZEN_NOW),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(manualEntry.create).not.toHaveBeenCalled();
    });

    it('rejects a non-manual goal with 400', async () => {
      const { service, manualEntry } = buildService({
        ...manualGoal,
        sourceKey: 'climbing.maxGrade',
      });
      await expect(
        service.create('u1', 'g1', validBody, OPEN_NOW),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(manualEntry.create).not.toHaveBeenCalled();
    });

    it("propagates 404 for someone else's goal", async () => {
      const { service, manualEntry } = buildService(
        new NotFoundException('Goal g1 not found'),
      );
      await expect(
        service.create('u2', 'g1', validBody, OPEN_NOW),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(manualEntry.create).not.toHaveBeenCalled();
    });

    it.each([
      [
        'a date outside the goal year',
        { ...validBody, eventDate: '2025-06-01T10:00:00Z' },
      ],
      ['a zero value', { ...validBody, value: 0 }],
      ['a NaN value', { ...validBody, value: Number.NaN }],
      ['a note over 500 characters', { ...validBody, note: 'x'.repeat(501) }],
    ])('rejects %s with 400', async (_description, body) => {
      const { service, manualEntry } = buildService();
      await expect(
        service.create('u1', 'g1', body, OPEN_NOW),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(manualEntry.create).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('replaces date, value and note of an owned entry', async () => {
      const { service, manualEntry } = buildService();

      await expect(
        service.update('u1', 'g1', 'm1', validBody, GRACE_NOW),
      ).resolves.toEqual(expectedView);
      expect(manualEntry.findFirst).toHaveBeenCalledWith({
        where: { id: 'm1', goalId: 'g1', userId: 'u1' },
      });
      expect(manualEntry.update).toHaveBeenCalledWith({
        where: { id: 'm1' },
        data: {
          eventDate: new Date('2026-05-01T00:00:00Z'),
          value: 2,
          note: 'run',
        },
      });
    });

    it('rejects an entry not belonging to the goal with 404', async () => {
      const { service, manualEntry } = buildService(manualGoal, null);
      await expect(
        service.update('u1', 'g1', 'other', validBody, OPEN_NOW),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(manualEntry.update).not.toHaveBeenCalled();
    });

    it('rejects a frozen goal with 409', async () => {
      const { service, manualEntry } = buildService();
      await expect(
        service.update('u1', 'g1', 'm1', validBody, FROZEN_NOW),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(manualEntry.update).not.toHaveBeenCalled();
    });

    it('rejects an invalid body with 400', async () => {
      const { service, manualEntry } = buildService();
      await expect(
        service.update('u1', 'g1', 'm1', { ...validBody, value: 0 }, OPEN_NOW),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(manualEntry.update).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('deletes an owned entry while open or in grace', async () => {
      const { service, manualEntry } = buildService();

      await service.remove('u1', 'g1', 'm1', OPEN_NOW);
      await service.remove('u1', 'g1', 'm1', GRACE_NOW);
      expect(manualEntry.delete).toHaveBeenCalledTimes(2);
      expect(manualEntry.delete).toHaveBeenCalledWith({ where: { id: 'm1' } });
    });

    it('rejects a frozen goal with 409', async () => {
      const { service, manualEntry } = buildService();
      await expect(
        service.remove('u1', 'g1', 'm1', FROZEN_NOW),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(manualEntry.delete).not.toHaveBeenCalled();
    });

    it('rejects an entry not belonging to the goal with 404', async () => {
      const { service, manualEntry } = buildService(manualGoal, null);
      await expect(
        service.remove('u1', 'g1', 'other', OPEN_NOW),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(manualEntry.delete).not.toHaveBeenCalled();
    });

    it('rejects a non-manual goal with 400', async () => {
      const { service, manualEntry } = buildService({
        ...manualGoal,
        sourceKey: 'climbing.ascents',
      });
      await expect(
        service.remove('u1', 'g1', 'm1', OPEN_NOW),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(manualEntry.delete).not.toHaveBeenCalled();
    });
  });
});
