import { BadRequestException } from '@nestjs/common';
import { GoalsController } from './goals.controller';
import type { GoalsService } from './goals.service';
import type { ManualEntryService } from './manual-entry.service';
import type { ContributionSourceRegistry } from './contribution-source.registry';
import type { ContributionSource } from './contribution-source';

const buildController = (over: {
  registryHas?: boolean;
  registrySource?: Partial<ContributionSource>;
  createGoal?: jest.Mock;
  getState?: jest.Mock;
  list?: jest.Mock;
  createEntry?: jest.Mock;
  goalSourceKey?: string;
} = {}) => {
  const prismaCreate = over.createGoal ?? jest.fn().mockResolvedValue({ id: 'g1' });
  const goals = {
    today: () => '2026-06-01',
    getState: over.getState ?? jest.fn().mockResolvedValue({ target: 100, current: 0, achieved: false, pace: null }),
    list: over.list ?? jest.fn().mockResolvedValue([]),
    createGoal: prismaCreate,
    findSourceKey: jest.fn().mockResolvedValue(over.goalSourceKey ?? 'manual'),
  } as unknown as GoalsService;
  const entries = {
    create: over.createEntry ?? jest.fn().mockResolvedValue({ id: 'm1' }),
  } as unknown as ManualEntryService;
  const registry = {
    has: jest.fn().mockReturnValue(over.registryHas ?? true),
    get: jest.fn().mockReturnValue(over.registrySource ?? { key: 'manual' }),
  } as unknown as ContributionSourceRegistry;
  return { controller: new GoalsController(goals, entries, registry), goals, entries, registry };
};

describe('GoalsController', () => {
  it('POST /goals odrzuca nieznany sourceKey', async () => {
    const { controller } = buildController({ registryHas: false });
    await expect(
      controller.create('u1', {
        name: 'Bieg', year: 2026, sourceKey: 'xxx',
        shape: 'CUMULATIVE', comparator: 'GTE', targetKind: 'FIXED', targetValue: 500,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('POST /goals odrzuca CALENDAR gdy źródło nie wspiera qualifyingDays', async () => {
    const { controller } = buildController({ registrySource: { key: 'manual' } });
    await expect(
      controller.create('u1', {
        name: 'Bieg', year: 2026, sourceKey: 'manual',
        shape: 'CUMULATIVE', comparator: 'GTE', targetKind: 'CALENDAR', targetFactor: 1,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('GET /goals/:id zwraca stan z asOf = today gdy brak query', async () => {
    const getState = jest.fn().mockResolvedValue({ target: 1, current: 1, achieved: true, pace: null });
    const { controller } = buildController({ getState });
    const res = await controller.getOne('u1', 'g1', undefined);
    expect(getState).toHaveBeenCalledWith('u1', 'g1', '2026-06-01');
    expect(res.achieved).toBe(true);
  });

  it('POST /goals/:id/entries odrzuca cel nie-manual', async () => {
    const { controller } = buildController({ goalSourceKey: 'climbing.sessions' });
    await expect(
      controller.addEntry('u1', 'g1', { eventDate: '2026-05-01', value: 1 }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
