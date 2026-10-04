import { BadRequestException, HttpStatus } from '@nestjs/common';
import { HTTP_CODE_METADATA } from '@nestjs/common/constants';
import { GoalsController } from './goals.controller';
import type { GoalsService } from './goals.service';
import type { ContributionSourceRegistry } from './contribution-source.registry';
import type { ContributionSource } from './contribution-source';
import type { CreateGoalDto, UpdateGoalDto } from './goals.dto';

const NOW = new Date('2026-06-01T00:00:00Z');

const validGoal: CreateGoalDto = {
  name: 'Run',
  year: 2026,
  sourceKey: 'manual',
  shape: 'CUMULATIVE',
  comparator: 'GTE',
  targetKind: 'FIXED',
  targetValue: 500,
};

const buildController = (
  over: {
    now?: Date;
    registryHas?: boolean;
    registrySource?: Partial<ContributionSource>;
  } = {},
) => {
  const goals = {
    now: () => over.now ?? NOW,
    getView: jest.fn().mockResolvedValue({ id: 'g1' }),
    list: jest.fn().mockResolvedValue([]),
    createGoal: jest.fn().mockResolvedValue({ id: 'g1' }),
    updateGoal: jest.fn().mockResolvedValue({ id: 'g1' }),
    deleteGoal: jest.fn().mockResolvedValue(undefined),
  };
  const registry = {
    has: jest.fn().mockReturnValue(over.registryHas ?? true),
    get: jest.fn().mockReturnValue(over.registrySource ?? { key: 'manual' }),
  } as unknown as ContributionSourceRegistry;
  return {
    controller: new GoalsController(goals as unknown as GoalsService, registry),
    goals,
  };
};

describe('GoalsController', () => {
  // region POST /goals

  it('POST /goals creates a valid goal', async () => {
    const { controller, goals } = buildController();
    await expect(controller.create('u1', validGoal)).resolves.toEqual({
      id: 'g1',
    });
    expect(goals.createGoal).toHaveBeenCalledWith('u1', validGoal);
  });

  it('POST /goals rejects an unknown sourceKey', async () => {
    const { controller } = buildController({ registryHas: false });
    await expect(
      controller.create('u1', {
        ...validGoal,
        sourceKey: 'xxx' as CreateGoalDto['sourceKey'],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('POST /goals rejects CALENDAR when the source does not support qualifyingDays', async () => {
    const { controller } = buildController({
      registrySource: { key: 'manual' },
    });
    await expect(
      controller.create('u1', {
        ...validGoal,
        targetKind: 'CALENDAR',
        targetValue: undefined,
        targetFactor: 1,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('POST /goals rejects a year outside current/next', async () => {
    const { controller, goals } = buildController();
    await expect(
      controller.create('u1', { ...validGoal, year: 2025 }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(goals.createGoal).not.toHaveBeenCalled();
  });

  it('POST /goals rejects a shape the source does not allow', async () => {
    const { controller, goals } = buildController();
    await expect(
      controller.create('u1', {
        ...validGoal,
        sourceKey: 'climbing.maxGrade',
        shape: 'CUMULATIVE',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(goals.createGoal).not.toHaveBeenCalled();
  });

  // endregion

  // region GET /goals

  it('GET /goals defaults to the current Polish year', async () => {
    // 23:30 UTC on 31 Dec 2026 is already 2027 in Warsaw.
    const now = new Date('2026-12-31T23:30:00Z');
    const { controller, goals } = buildController({ now });
    await controller.list('u1', undefined, undefined);
    expect(goals.list).toHaveBeenCalledWith('u1', 2027, now);
  });

  it('GET /goals filters by the year query', async () => {
    const { controller, goals } = buildController();
    await controller.list('u1', '2025', '2025-12-31T12:00:00Z');
    expect(goals.list).toHaveBeenCalledWith(
      'u1',
      2025,
      new Date('2025-12-31T12:00:00Z'),
    );
  });

  it('GET /goals rejects an invalid year query', async () => {
    const { controller } = buildController();
    await expect(
      controller.list('u1', '20x6', undefined),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  // endregion

  // region GET /goals/:id

  it('GET /goals/:id defaults asOf to now when no query is given', async () => {
    const { controller, goals } = buildController();
    await controller.getOne('u1', 'g1', undefined);
    expect(goals.getView).toHaveBeenCalledWith('u1', 'g1', NOW);
  });

  it('GET /goals/:id parses the asOf query into a Date', async () => {
    const { controller, goals } = buildController();
    await controller.getOne('u1', 'g1', '2026-03-15T12:00:00Z');
    expect(goals.getView).toHaveBeenCalledWith(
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

  // endregion

  // region PATCH / DELETE /goals/:id

  it('PATCH /goals/:id forwards a valid body to the service', async () => {
    const { controller, goals } = buildController();
    await controller.update('u1', 'g1', { name: 'New' });
    expect(goals.updateGoal).toHaveBeenCalledWith('u1', 'g1', { name: 'New' });
  });

  it.each(['sourceKey', 'year'])(
    'PATCH /goals/:id rejects %s in the body with 400',
    async (field) => {
      const { controller, goals } = buildController();
      await expect(
        controller.update('u1', 'g1', {
          [field]: 2027,
        } as unknown as UpdateGoalDto),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(goals.updateGoal).not.toHaveBeenCalled();
    },
  );

  it('DELETE /goals/:id deletes through the service and answers 204', async () => {
    const { controller, goals } = buildController();
    await expect(controller.remove('u1', 'g1')).resolves.toBeUndefined();
    expect(goals.deleteGoal).toHaveBeenCalledWith('u1', 'g1');
    expect(
      Reflect.getMetadata(HTTP_CODE_METADATA, GoalsController.prototype.remove),
    ).toBe(HttpStatus.NO_CONTENT);
  });

  // endregion
});
