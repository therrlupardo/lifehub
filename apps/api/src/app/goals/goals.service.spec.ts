import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '@lifehub/database';
import { GoalsService } from './goals.service';
import { ContributionSourceRegistry } from './contribution-source.registry';
import type { ContributionSource } from './contribution-source';
import type { CreateGoalDto } from './goals.dto';

const source = (
  over: Partial<ContributionSource> = {},
): ContributionSource => ({
  key: 'manual',
  emit: jest
    .fn()
    .mockResolvedValue([
      { eventDate: new Date('2026-03-01T00:00:00Z'), value: 30, ref: 'm1' },
    ]),
  ...over,
});

const goalRow = (over: Record<string, unknown> = {}) => ({
  id: 'g1',
  userId: 'u1',
  name: 'Goal',
  year: 2026,
  sourceKey: 'manual',
  params: {},
  shape: 'CUMULATIVE',
  comparator: 'GTE',
  targetKind: 'FIXED',
  targetValue: 100,
  targetFactor: null,
  ...over,
});

const maxGradeGoal = (over: Record<string, unknown> = {}) =>
  goalRow({
    sourceKey: 'climbing.maxGrade',
    params: { scaleId: 's1' },
    shape: 'THRESHOLD',
    targetValue: 3,
    ...over,
  });

const GRADES = [
  { rank: 1, label: '6a' },
  { rank: 2, label: '6b' },
  { rank: 3, label: '7a' },
];

/** Clocks relative to a 2026 goal. */
const OPEN_NOW = new Date('2026-06-01T10:00:00Z');
const GRACE_NOW = new Date('2027-01-15T10:00:00Z');
const FROZEN_NOW = new Date('2027-02-01T10:00:00Z');

const buildService = (
  goal: unknown,
  src: ContributionSource,
  options: { now?: Date; scale?: unknown } = {},
) => {
  const prisma = {
    goal: {
      findFirst: jest.fn().mockResolvedValue(goal),
      findMany: jest.fn().mockResolvedValue(goal ? [goal] : []),
      create: jest.fn().mockResolvedValue({ id: 'g-new' }),
      update: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ ...(goal as object), ...stripUndefined(data) }),
        ),
      delete: jest.fn().mockReturnValue('goal-delete'),
    },
    manualEntry: {
      deleteMany: jest.fn().mockReturnValue('entries-delete'),
    },
    grade: { findMany: jest.fn().mockResolvedValue(GRADES) },
    gradeScale: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          options.scale === undefined
            ? { grades: [{ id: 'gr' }] }
            : options.scale,
        ),
    },
    $transaction: jest.fn().mockResolvedValue([]),
  };
  const registry = new ContributionSourceRegistry([src]);
  const service = new GoalsService(
    prisma as unknown as PrismaService,
    registry,
  );
  jest.spyOn(service, 'now').mockReturnValue(options.now ?? OPEN_NOW);
  return { service, prisma };
};

function stripUndefined(data: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(data).filter(([, value]) => value !== undefined),
  );
}

const maxGradeSource = (ranks: number[]) =>
  source({
    key: 'climbing.maxGrade',
    emit: jest.fn().mockResolvedValue(
      ranks.map((rank, index) => ({
        eventDate: new Date('2026-03-01T00:00:00Z'),
        value: rank,
        ref: `e${index}`,
      })),
    ),
  });

describe('GoalsService.getView', () => {
  it('computes a FIXED/CUMULATIVE goal state through the engine', async () => {
    const { service } = buildService(goalRow(), source());
    const view = await service.getView('u1', 'g1');
    expect(view.state.target).toBe(100);
    expect(view.state.current).toBe(30);
    expect(view.state.achieved).toBe(false);
    expect(view).toMatchObject({
      id: 'g1',
      name: 'Goal',
      year: 2026,
      sourceKey: 'manual',
      editability: 'OPEN',
      display: null,
    });
  });

  it('derives editability from the real clock', async () => {
    const { service } = buildService(goalRow(), source(), {
      now: FROZEN_NOW,
    });
    const view = await service.getView('u1', 'g1');
    expect(view.editability).toBe('FROZEN');
  });

  it('throws NotFound when the goal does not belong to the user', async () => {
    const { service, prisma } = buildService(null, source());
    await expect(service.getView('u1', 'gX')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.goal.findFirst).toHaveBeenCalledWith({
      where: { id: 'gX', userId: 'u1' },
    });
  });

  it('resolves a CALENDAR target as factor × calendarDays rounded up', async () => {
    const src = source({
      calendarDays: jest.fn().mockResolvedValue(365),
    });
    const { service } = buildService(
      goalRow({
        targetKind: 'CALENDAR',
        targetValue: null,
        targetFactor: 0.95,
      }),
      src,
    );
    const view = await service.getView('u1', 'g1');
    expect(view.state.target).toBe(347); // ⌈0.95 × 365⌉ = ⌈346.75⌉
  });

  it('throws when a CALENDAR goal has a source without calendarDays', async () => {
    const { service } = buildService(
      goalRow({
        targetKind: 'CALENDAR',
        targetValue: null,
        targetFactor: 0.95,
      }),
      source(), // no calendarDays
    );
    await expect(service.getView('u1', 'g1')).rejects.toThrow(
      'does not provide calendar days',
    );
  });

  describe('display', () => {
    it('maps target and best rank to grade labels of the scale', async () => {
      const { service, prisma } = buildService(
        maxGradeGoal(),
        maxGradeSource([1, 2]),
      );
      const view = await service.getView('u1', 'g1');
      expect(view.display).toEqual({ target: '7a', current: '6b' });
      expect(prisma.grade.findMany).toHaveBeenCalledWith({
        where: { scaleId: 's1', scale: { userId: 'u1' } },
        select: { rank: true, label: true },
      });
    });

    it('has a null current label when nothing is climbed yet', async () => {
      const { service } = buildService(maxGradeGoal(), maxGradeSource([]));
      const view = await service.getView('u1', 'g1');
      expect(view.display).toEqual({ target: '7a', current: null });
    });

    it('falls back to the raw rank when the scale lacks it', async () => {
      const { service } = buildService(
        maxGradeGoal({ targetValue: 9 }),
        maxGradeSource([]),
      );
      const view = await service.getView('u1', 'g1');
      expect(view.display).toEqual({ target: '9', current: null });
    });
  });
});

describe('GoalsService.list', () => {
  it('lists only the goals of the requested year', async () => {
    const { service, prisma } = buildService(goalRow(), source());
    const views = await service.list('u1', 2026);
    expect(prisma.goal.findMany).toHaveBeenCalledWith({
      where: { userId: 'u1', year: 2026 },
      orderBy: { createdAt: 'asc' },
    });
    expect(views).toHaveLength(1);
    expect(views[0].editability).toBe('OPEN');
  });
});

describe('GoalsService.createGoal', () => {
  const maxGradeDto: CreateGoalDto = {
    name: 'Climb 7a',
    year: 2026,
    sourceKey: 'climbing.maxGrade',
    params: { scaleId: 's1' },
    shape: 'THRESHOLD',
    comparator: 'GTE',
    targetKind: 'FIXED',
    targetValue: 3,
  };

  it('creates a max-grade goal when the rank exists on the user’s scale', async () => {
    const { service, prisma } = buildService(null, source());
    await service.createGoal('u1', maxGradeDto);
    expect(prisma.gradeScale.findFirst).toHaveBeenCalledWith({
      where: { id: 's1', userId: 'u1' },
      select: { grades: { where: { rank: 3 }, select: { id: true } } },
    });
    expect(prisma.goal.create).toHaveBeenCalled();
  });

  it('rejects a max-grade goal whose scale is not the user’s', async () => {
    const { service, prisma } = buildService(null, source(), { scale: null });
    await expect(service.createGoal('u1', maxGradeDto)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.goal.create).not.toHaveBeenCalled();
  });

  it('rejects a max-grade goal whose rank is not on the scale', async () => {
    const { service } = buildService(null, source(), {
      scale: { grades: [] },
    });
    await expect(service.createGoal('u1', maxGradeDto)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('rejects a max-grade goal without scaleId or with a fractional rank', async () => {
    const { service } = buildService(null, source());
    await expect(
      service.createGoal('u1', { ...maxGradeDto, params: {} }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.createGoal('u1', { ...maxGradeDto, targetValue: 2.5 }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('does not look up scales for other sources', async () => {
    const { service, prisma } = buildService(null, source());
    await service.createGoal('u1', {
      ...maxGradeDto,
      sourceKey: 'manual',
      params: undefined,
    });
    expect(prisma.gradeScale.findFirst).not.toHaveBeenCalled();
  });
});

describe('GoalsService.updateGoal', () => {
  it('updates an OPEN goal and returns its view', async () => {
    const { service, prisma } = buildService(goalRow(), source());
    const view = await service.updateGoal('u1', 'g1', {
      name: 'Renamed',
      targetValue: 200,
    });
    expect(prisma.goal.update).toHaveBeenCalledWith({
      where: { id: 'g1' },
      data: {
        name: 'Renamed',
        params: undefined,
        shape: undefined,
        comparator: undefined,
        targetValue: 200,
      },
    });
    expect(view.name).toBe('Renamed');
    expect(view.state.target).toBe(200);
  });

  it.each([
    ['GRACE', GRACE_NOW],
    ['FROZEN', FROZEN_NOW],
  ])('rejects a %s goal with 409', async (_label, now) => {
    const { service, prisma } = buildService(goalRow(), source(), { now });
    await expect(
      service.updateGoal('u1', 'g1', { name: 'X' }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.goal.update).not.toHaveBeenCalled();
  });

  it('throws NotFound for another user’s goal', async () => {
    const { service } = buildService(null, source());
    await expect(
      service.updateGoal('u1', 'gX', { name: 'X' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects a shape the source does not allow', async () => {
    const { service } = buildService(
      goalRow({ sourceKey: 'climbing.sessions' }),
      source({ key: 'climbing.sessions' }),
    );
    await expect(
      service.updateGoal('u1', 'g1', { shape: 'THRESHOLD' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects targetValue on a CALENDAR goal', async () => {
    const { service } = buildService(
      goalRow({ targetKind: 'CALENDAR', targetValue: null, targetFactor: 1 }),
      source(),
    );
    await expect(
      service.updateGoal('u1', 'g1', { targetValue: 5 }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('updates the targetFactor of a CALENDAR goal', async () => {
    const { service, prisma } = buildService(
      goalRow({
        sourceKey: 'training.qualifiedDays',
        targetKind: 'CALENDAR',
        targetValue: null,
        targetFactor: 0.95,
      }),
      source({
        key: 'training.qualifiedDays',
        calendarDays: jest.fn().mockResolvedValue(100),
      }),
    );
    const view = await service.updateGoal('u1', 'g1', { targetFactor: 0.9 });
    expect(prisma.goal.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ targetFactor: 0.9 }),
      }),
    );
    expect(view.state.target).toBe(90);
  });

  it('rejects targetFactor on a FIXED goal', async () => {
    const { service } = buildService(goalRow(), source());
    await expect(
      service.updateGoal('u1', 'g1', { targetFactor: 0.9 }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('validates a new max-grade target rank against the stored scale', async () => {
    const { service, prisma } = buildService(
      maxGradeGoal(),
      maxGradeSource([]),
      { scale: { grades: [] } },
    );
    await expect(
      service.updateGoal('u1', 'g1', { targetValue: 7 }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.gradeScale.findFirst).toHaveBeenCalledWith({
      where: { id: 's1', userId: 'u1' },
      select: { grades: { where: { rank: 7 }, select: { id: true } } },
    });
  });

  it('validates the stored max-grade rank against a new scale', async () => {
    const { service, prisma } = buildService(
      maxGradeGoal(),
      maxGradeSource([]),
    );
    await service.updateGoal('u1', 'g1', { params: { scaleId: 's2' } });
    expect(prisma.gradeScale.findFirst).toHaveBeenCalledWith({
      where: { id: 's2', userId: 'u1' },
      select: { grades: { where: { rank: 3 }, select: { id: true } } },
    });
  });

  it('skips the scale check when neither target nor params change', async () => {
    const { service, prisma } = buildService(
      maxGradeGoal(),
      maxGradeSource([]),
    );
    await service.updateGoal('u1', 'g1', { name: 'X' });
    expect(prisma.gradeScale.findFirst).not.toHaveBeenCalled();
  });
});

describe('GoalsService.deleteGoal', () => {
  it.each([
    ['OPEN', OPEN_NOW],
    ['GRACE', GRACE_NOW],
  ])(
    'deletes a %s goal with its entries in one transaction',
    async (_label, now) => {
      const { service, prisma } = buildService(goalRow(), source(), { now });
      await service.deleteGoal('u1', 'g1');
      expect(prisma.manualEntry.deleteMany).toHaveBeenCalledWith({
        where: { goalId: 'g1', userId: 'u1' },
      });
      expect(prisma.goal.delete).toHaveBeenCalledWith({ where: { id: 'g1' } });
      expect(prisma.$transaction).toHaveBeenCalledWith([
        'entries-delete',
        'goal-delete',
      ]);
    },
  );

  it('rejects a FROZEN goal with 409', async () => {
    const { service, prisma } = buildService(goalRow(), source(), {
      now: FROZEN_NOW,
    });
    await expect(service.deleteGoal('u1', 'g1')).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('throws NotFound for another user’s goal', async () => {
    const { service, prisma } = buildService(null, source());
    await expect(service.deleteGoal('u1', 'gX')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
