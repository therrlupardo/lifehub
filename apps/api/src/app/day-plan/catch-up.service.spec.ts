import { Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@lifehub/database';
import { CatchUpService } from './catch-up.service';
import { taskViewOf } from './day-plan-records';
import type { DayPlanService } from './day-plan.service';
import type { TaskRefResolver } from './task-ref-resolver';
import {
  TaskRefLookup,
  TaskRefResolverRegistry,
} from './task-ref-resolver.registry';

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
  refKind: null,
  refId: null,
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

/** Routine "stretch" was completed on Monday. */
const routineResolver: TaskRefResolver = {
  kind: 'routine',
  resolve: async (userId, ids) =>
    new Map(
      ids
        .filter((id) => id === 'stretch')
        .map((id) => [
          id,
          {
            title: 'Rozciąganie wieczorne',
            url: `/training/routines/${id}`,
            doneDays: new Set([MONDAY]),
          },
        ]),
    ),
  isAvailable: async () => true,
};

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
    viewTask: jest.fn((userId, task, day, today) =>
      Promise.resolve(
        taskViewOf(task, day, today, new TaskRefLookup(new Map())),
      ),
    ),
  };
  return {
    service: new CatchUpService(
      prisma as unknown as PrismaService,
      dayPlans as unknown as DayPlanService,
      new TaskRefResolverRegistry([routineResolver]),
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
        // Done through its routine on Monday — not left over.
        taskRow('stretching', { refKind: 'routine', refId: 'stretch' }),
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
        refKind: null,
        refId: null,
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

  it('carries the Odwołanie over to the copy', async () => {
    const { service, dayPlanTask } = buildService(
      mondayPlan([taskRow('yoga', { refKind: 'routine', refId: 'yoga' })]),
    );

    await service.accept('u1', THURSDAY, 'yoga');

    expect(dayPlanTask.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ refKind: 'routine', refId: 'yoga' }),
    });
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
