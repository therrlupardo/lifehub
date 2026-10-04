import { BadRequestException } from '@nestjs/common';
import { GoalsController } from './goals.controller';
import type { GoalsService } from './goals.service';
import type { ContributionSourceRegistry } from './contribution-source.registry';
import type { ContributionSource } from './contribution-source';

const NOW = new Date('2026-06-01T00:00:00Z');

const buildController = (
  over: {
    registryHas?: boolean;
    registrySource?: Partial<ContributionSource>;
    createGoal?: jest.Mock;
    getState?: jest.Mock;
    list?: jest.Mock;
  } = {},
) => {
  const prismaCreate =
    over.createGoal ?? jest.fn().mockResolvedValue({ id: 'g1' });
  const goals = {
    now: () => NOW,
    getState:
      over.getState ??
      jest.fn().mockResolvedValue({
        target: 100,
        current: 0,
        achieved: false,
        pace: null,
      }),
    list: over.list ?? jest.fn().mockResolvedValue([]),
    createGoal: prismaCreate,
  } as unknown as GoalsService;
  const registry = {
    has: jest.fn().mockReturnValue(over.registryHas ?? true),
    get: jest.fn().mockReturnValue(over.registrySource ?? { key: 'manual' }),
  } as unknown as ContributionSourceRegistry;
  return {
    controller: new GoalsController(goals, registry),
    goals,
    registry,
  };
};

describe('GoalsController', () => {
  it('POST /goals rejects an unknown sourceKey', async () => {
    const { controller } = buildController({ registryHas: false });
    await expect(
      controller.create('u1', {
        name: 'Run',
        year: 2026,
        sourceKey: 'xxx',
        shape: 'CUMULATIVE',
        comparator: 'GTE',
        targetKind: 'FIXED',
        targetValue: 500,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('POST /goals rejects CALENDAR when the source does not support qualifyingDays', async () => {
    const { controller } = buildController({
      registrySource: { key: 'manual' },
    });
    await expect(
      controller.create('u1', {
        name: 'Run',
        year: 2026,
        sourceKey: 'manual',
        shape: 'CUMULATIVE',
        comparator: 'GTE',
        targetKind: 'CALENDAR',
        targetFactor: 1,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('GET /goals/:id defaults asOf to now when no query is given', async () => {
    const getState = jest
      .fn()
      .mockResolvedValue({ target: 1, current: 1, achieved: true, pace: null });
    const { controller } = buildController({ getState });
    const res = await controller.getOne('u1', 'g1', undefined);
    expect(getState).toHaveBeenCalledWith('u1', 'g1', NOW);
    expect(res.achieved).toBe(true);
  });

  it('GET /goals/:id parses the asOf query into a Date', async () => {
    const getState = jest
      .fn()
      .mockResolvedValue({ target: 1, current: 1, achieved: true, pace: null });
    const { controller } = buildController({ getState });
    await controller.getOne('u1', 'g1', '2026-03-15T12:00:00Z');
    expect(getState).toHaveBeenCalledWith(
      'u1',
      'g1',
      new Date('2026-03-15T12:00:00Z'),
    );
  });

  it('GET /goals/:id rejects an invalid asOf query', async () => {
    const { controller } = buildController();
    await expect(
      controller.getOne('u1', 'g1', 'not-a-date'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
