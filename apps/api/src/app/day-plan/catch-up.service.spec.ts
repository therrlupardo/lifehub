import { Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@lifehub/database';
import { CatchUpService } from './catch-up.service';
import type { DayPlanService } from './day-plan.service';

// Wednesday 2026-11-18, evening in Poland: planning Thursday.
const NOW = new Date('2026-11-18T20:00:00Z');
const MONDAY = '2026-11-16';
const WEDNESDAY = '2026-11-18';
const THURSDAY = '2026-11-19';

const taskRow = (id: string, overrides: Record<string, unknown> = {}) => ({
  id,
  dayPlanId: 'monday-plan',
  title: `Zadanie ${id}`,
  note: null,
  status: 'TODO',
  completedAt: null,
  position: 0,
  recurringTaskId: null,
  copiedFromId: null,
  catchUpOutcome: null,
  deletedAt: null,
  createdAt: NOW,
  ...overrides,
});

const mondayPlan = (tasks: unknown[]) => ({
  id: 'monday-plan',
  userId: 'u1',
  date: new Date(`${MONDAY}T00:00:00.000Z`),
  plannedAt: new Date('2026-11-15T20:00:00Z'),
  createdAt: NOW,
  tasks,
});

const buildService = (source: unknown) => {
  const dayPlan = { findFirst: jest.fn().mockResolvedValue(source) };
  const dayPlanTask = {
    create: jest
      .fn()
      .mockImplementation(({ data }) => Promise.resolve(taskRow('copy', data))),
    update: jest.fn().mockResolvedValue(taskRow('left-over')),
  };
  const prisma = {
    dayPlan,
    dayPlanTask,
    $transaction: jest.fn((operations: Promise<unknown>[]) =>
      Promise.all(operations),
    ),
  };
  const dayPlans = {
    requirePlan: jest.fn().mockResolvedValue({ id: 'thursday-plan' }),
    nextPosition: jest.fn().mockResolvedValue(4),
  };
  return {
    service: new CatchUpService(
      prisma as unknown as PrismaService,
      dayPlans as unknown as DayPlanService,
    ),
    ...prisma,
    dayPlans,
  };
};

describe('CatchUpService', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(NOW);
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('suggests one-off leftovers of the last Ułożony plan before the day', async () => {
    const { service, dayPlan } = buildService(
      mondayPlan([
        taskRow('left-over'),
        taskRow('done', { status: 'DONE', completedAt: NOW }),
        taskRow('recurring', { recurringTaskId: 'tpl-1' }),
        taskRow('dismissed', { catchUpOutcome: 'DISMISSED' }),
      ]),
    );

    await expect(service.suggestions('u1', THURSDAY)).resolves.toEqual([
      {
        taskId: 'left-over',
        title: 'Zadanie left-over',
        note: null,
        fromDate: MONDAY,
      },
    ]);
    expect(dayPlan.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: 'u1',
          plannedAt: { not: null },
          date: { lt: new Date(`${THURSDAY}T00:00:00.000Z`) },
        },
        orderBy: { date: 'desc' },
      }),
    );
  });

  it('suggests nothing without an earlier Ułożony plan', async () => {
    const { service } = buildService(null);

    await expect(service.suggestions('u1', THURSDAY)).resolves.toEqual([]);
  });

  it('accepts a suggestion as a copy at the end of the day, the original Pominięte', async () => {
    const { service, dayPlanTask, dayPlans } = buildService(
      mondayPlan([taskRow('left-over', { note: 'po pracy' })]),
    );

    const copy = await service.accept('u1', THURSDAY, 'left-over');

    expect(dayPlans.requirePlan).toHaveBeenCalledWith(
      'u1',
      THURSDAY,
      WEDNESDAY,
    );
    expect(dayPlanTask.create).toHaveBeenCalledWith({
      data: {
        dayPlanId: 'thursday-plan',
        title: 'Zadanie left-over',
        note: 'po pracy',
        position: 4,
        copiedFromId: 'left-over',
      },
    });
    expect(dayPlanTask.update).toHaveBeenCalledWith({
      where: { id: 'left-over' },
      data: { catchUpOutcome: 'ACCEPTED', status: 'SKIPPED' },
    });
    expect(copy).toEqual(
      expect.objectContaining({ copiedFromId: 'left-over', status: 'todo' }),
    );
  });

  it('dismisses a suggestion for good', async () => {
    const { service, dayPlanTask } = buildService(
      mondayPlan([taskRow('left-over')]),
    );

    await service.dismiss('u1', THURSDAY, 'left-over');

    expect(dayPlanTask.update).toHaveBeenCalledWith({
      where: { id: 'left-over' },
      data: { catchUpOutcome: 'DISMISSED' },
    });
  });

  it('refuses a task that is not a suggestion for the day', async () => {
    const { service, dayPlanTask } = buildService(
      mondayPlan([taskRow('accepted', { catchUpOutcome: 'ACCEPTED' })]),
    );

    await expect(service.accept('u1', THURSDAY, 'accepted')).rejects.toThrow(
      NotFoundException,
    );
    await expect(service.dismiss('u1', THURSDAY, 'foreign')).rejects.toThrow(
      NotFoundException,
    );
    expect(dayPlanTask.create).not.toHaveBeenCalled();
    expect(dayPlanTask.update).not.toHaveBeenCalled();
  });
});
