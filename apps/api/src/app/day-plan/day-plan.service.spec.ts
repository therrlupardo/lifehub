import { BadRequestException, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@lifehub/database';
import { RoutineTaskRefResolver } from '../training/sources/routine-task-ref.resolver';
import { DayPlanService } from './day-plan.service';
import { TaskRefResolverRegistry } from './task-ref-resolver.registry';

// 2026-11-16 (Monday), 11:00 in Poland.
const NOW = new Date('2026-11-16T10:00:00Z');
const TODAY = '2026-11-16';
const YESTERDAY = '2026-11-15';
const TOMORROW = '2026-11-17';

const planRow = (overrides: Record<string, unknown> = {}) => ({
  id: 'plan-1',
  userId: 'u1',
  date: new Date(`${TODAY}T00:00:00.000Z`),
  plannedAt: null,
  createdAt: NOW,
  ...overrides,
});

const taskRow = (overrides: Record<string, unknown> = {}) => ({
  id: 'task-1',
  dayPlanId: 'plan-1',
  title: 'Zadzwonić do mamy',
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

const templateRow = (overrides: Record<string, unknown> = {}) => ({
  id: 'tpl-1',
  userId: 'u1',
  title: 'Rozciąganie',
  note: null,
  rhythm: { type: 'daily' },
  active: true,
  deletedAt: null,
  refKind: null,
  refId: null,
  createdAt: NOW,
  ...overrides,
});

// The routine "Rozciąganie wieczorne" and its sessions (Polish time = UTC+1).
const STRETCHING = { id: 'stretch', name: 'Rozciąganie wieczorne' };
const stretchingRef = { refKind: 'routine', refId: 'stretch' };
const sessionRow = (startedAt: string, complete = true) => ({
  routineId: 'stretch',
  startedAt: new Date(startedAt),
  itemsDone: complete ? ['i1', 'i2'] : ['i1'],
  plannedItemIds: ['i1', 'i2'],
});

const buildPrisma = (
  over: {
    plan?: unknown;
    plans?: unknown[];
    templates?: unknown[];
    occurrences?: unknown[];
    tasks?: unknown[];
    ownedTask?: unknown;
    routines?: unknown[];
    sessions?: unknown[];
  } = {},
) => {
  const dayPlan = {
    findUnique: jest
      .fn()
      .mockResolvedValue('plan' in over ? over.plan : planRow()),
    upsert: jest.fn().mockResolvedValue(planRow()),
    update: jest
      .fn()
      .mockResolvedValue(
        planRow({ plannedAt: new Date('2026-11-16T20:00:00Z') }),
      ),
    findMany: jest.fn().mockResolvedValue(over.plans ?? []),
  };
  const dayPlanTask = {
    // First call: the plan's occurrences; later calls: its visible tasks.
    findMany: jest
      .fn()
      .mockImplementation(({ where }) =>
        Promise.resolve(
          where.recurringTaskId
            ? (over.occurrences ?? [])
            : (over.tasks ?? [taskRow()]),
        ),
      ),
    aggregate: jest.fn().mockResolvedValue({ _max: { position: 2 } }),
    createMany: jest.fn().mockResolvedValue({ count: 1 }),
    create: jest.fn().mockResolvedValue(taskRow({ id: 'new', position: 3 })),
    update: jest
      .fn()
      .mockImplementation(({ data }) => Promise.resolve(taskRow(data))),
    delete: jest.fn().mockResolvedValue(taskRow()),
    findFirst: jest
      .fn()
      .mockResolvedValue(
        'ownedTask' in over
          ? over.ownedTask
          : { ...taskRow(), dayPlan: planRow() },
      ),
  };
  const recurringTask = {
    findMany: jest.fn().mockResolvedValue(over.templates ?? []),
  };
  const routines = over.routines ?? [STRETCHING];
  const routine = {
    findMany: jest.fn().mockResolvedValue(routines),
    findFirst: jest.fn().mockResolvedValue(routines[0] ?? null),
  };
  const trainingSession = {
    findMany: jest.fn().mockResolvedValue(over.sessions ?? []),
  };
  const prisma = {
    dayPlan,
    dayPlanTask,
    recurringTask,
    routine,
    trainingSession,
    $transaction: jest.fn().mockResolvedValue([]),
  };
  const asPrisma = prisma as unknown as PrismaService;
  return {
    service: new DayPlanService(
      asPrisma,
      new TaskRefResolverRegistry([new RoutineTaskRefResolver(asPrisma)]),
    ),
    ...prisma,
  };
};

describe('DayPlanService', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(NOW);
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  // region reading

  it('materializes due occurrences when today is read, creating the plan for them', async () => {
    const { service, dayPlan, dayPlanTask } = buildPrisma({
      plan: null,
      templates: [
        templateRow(),
        templateRow({
          id: 'tpl-weekend',
          rhythm: { type: 'weekdays', weekdays: [5, 6] },
        }),
      ],
    });

    const view = await service.getPlan('u1', TODAY);

    expect(dayPlan.upsert).toHaveBeenCalledWith({
      where: {
        userId_date: {
          userId: 'u1',
          date: new Date(`${TODAY}T00:00:00.000Z`),
        },
      },
      create: { userId: 'u1', date: new Date(`${TODAY}T00:00:00.000Z`) },
      update: {},
    });
    expect(dayPlanTask.createMany).toHaveBeenCalledWith({
      data: [
        {
          dayPlanId: 'plan-1',
          title: 'Rozciąganie',
          note: null,
          recurringTaskId: 'tpl-1',
          position: 3,
          refKind: null,
          refId: null,
        },
      ],
      skipDuplicates: true,
    });
    expect(view).toEqual({
      date: TODAY,
      exists: true,
      plannedAt: null,
      tasks: [
        {
          id: 'task-1',
          title: 'Zadzwonić do mamy',
          note: null,
          status: 'todo',
          recurringTaskId: null,
          copiedFromId: null,
          ref: null,
        },
      ],
    });
  });

  it('does not materialize an occurrence twice, even a deleted one', async () => {
    const { service, dayPlanTask } = buildPrisma({
      templates: [templateRow()],
      occurrences: [{ recurringTaskId: 'tpl-1' }],
    });

    await service.getPlan('u1', TOMORROW);

    expect(dayPlanTask.findMany).toHaveBeenCalledWith({
      where: { dayPlanId: 'plan-1', recurringTaskId: { not: null } },
      select: { recurringTaskId: true },
    });
    expect(dayPlanTask.createMany).not.toHaveBeenCalled();
  });

  it('never materializes a past day and reads its unfinished Zadania as Pominięte', async () => {
    const { service, recurringTask, dayPlanTask } = buildPrisma({
      plan: planRow({ date: new Date(`${YESTERDAY}T00:00:00.000Z`) }),
      templates: [templateRow()],
    });

    const view = await service.getPlan('u1', YESTERDAY);

    expect(recurringTask.findMany).not.toHaveBeenCalled();
    expect(dayPlanTask.createMany).not.toHaveBeenCalled();
    expect(view.tasks[0].status).toBe('skipped');
  });

  it('reports brak planu without creating one when nothing falls on the day', async () => {
    const { service, dayPlan } = buildPrisma({ plan: null });

    await expect(service.getPlan('u1', TOMORROW)).resolves.toEqual({
      date: TOMORROW,
      exists: false,
      plannedAt: null,
      tasks: [],
    });
    expect(dayPlan.upsert).not.toHaveBeenCalled();
  });

  it('summarizes the day axis without writing, projecting occurrences from today on', async () => {
    const { service, dayPlan, dayPlanTask } = buildPrisma({
      templates: [templateRow()],
      plans: [
        planRow({
          date: new Date(`${YESTERDAY}T00:00:00.000Z`),
          plannedAt: NOW,
          tasks: [
            { status: 'DONE', recurringTaskId: 'tpl-1', deletedAt: null },
            { status: 'TODO', recurringTaskId: null, deletedAt: null },
          ],
        }),
        planRow({
          tasks: [{ status: 'TODO', recurringTaskId: 'tpl-1', deletedAt: NOW }],
        }),
      ],
    });

    const days = await service.listDays('u1', YESTERDAY, TOMORROW);

    expect(days).toEqual([
      {
        date: YESTERDAY,
        exists: true,
        planned: true,
        taskCount: 2,
        doneCount: 1,
      },
      // Today's occurrence was deleted — it does not come back.
      { date: TODAY, exists: true, planned: false, taskCount: 0, doneCount: 0 },
      // Tomorrow has no plan yet, but the daily template will put one Zadanie on it.
      {
        date: TOMORROW,
        exists: false,
        planned: false,
        taskCount: 1,
        doneCount: 0,
      },
    ]);
    expect(dayPlan.upsert).not.toHaveBeenCalled();
    expect(dayPlanTask.createMany).not.toHaveBeenCalled();
  });

  // endregion

  // region Odwołanie

  it('ticks „Rozciąganie wieczorne” once the routine is completed that day, not another', async () => {
    const task = taskRow({ title: 'Rozciąganie wieczorne', ...stretchingRef });
    const yesterdayEvening = buildPrisma({
      tasks: [task],
      // 22:00 on the 15th in Poland — the day before.
      sessions: [sessionRow('2026-11-15T21:00:00Z')],
    });
    expect((await yesterdayEvening.service.getPlan('u1', TODAY)).tasks).toEqual(
      [
        expect.objectContaining({
          status: 'todo',
          ref: {
            kind: 'routine',
            id: 'stretch',
            title: 'Rozciąganie wieczorne',
            url: '/training/routines/stretch',
            done: false,
          },
        }),
      ],
    );

    const partialToday = buildPrisma({
      tasks: [task],
      sessions: [sessionRow('2026-11-16T19:00:00Z', false)],
    });
    expect((await partialToday.service.getPlan('u1', TODAY)).tasks[0]).toEqual(
      expect.objectContaining({ status: 'todo' }),
    );

    const lateTonight = buildPrisma({
      tasks: [task],
      // 23:30 on the 16th in Poland — still today.
      sessions: [sessionRow('2026-11-16T22:30:00Z')],
    });
    const view = await lateTonight.service.getPlan('u1', TODAY);
    expect(view.tasks[0]).toEqual(
      expect.objectContaining({
        status: 'done',
        ref: expect.objectContaining({ done: true }),
      }),
    );
    // Only the user's own sessions of the day, in Polish time.
    expect(lateTonight.trainingSession.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: 'u1',
          routineId: { in: ['stretch'] },
          startedAt: {
            gte: new Date('2026-11-15T23:00:00Z'),
            lt: new Date('2026-11-16T23:00:00Z'),
          },
        },
      }),
    );
  });

  it('resolves every Odwołanie of a read in one query per kind', async () => {
    const { service, routine, trainingSession } = buildPrisma({
      tasks: [
        taskRow({ id: 'a', ...stretchingRef }),
        taskRow({ id: 'b', ...stretchingRef }),
        taskRow({ id: 'c', refKind: 'routine', refId: 'yoga' }),
        taskRow({ id: 'd' }),
      ],
    });

    await service.getPlan('u1', TODAY);

    expect(routine.findMany).toHaveBeenCalledTimes(1);
    expect(routine.findMany).toHaveBeenCalledWith({
      where: {
        id: { in: ['stretch', 'yoga'] },
        archivedAt: null,
        OR: [{ userId: null }, { userId: 'u1' }],
      },
      select: { id: true, name: true },
    });
    expect(trainingSession.findMany).toHaveBeenCalledTimes(1);
  });

  it('keeps reading done when a Zadanie done through its routine is unticked by hand', async () => {
    const { service, dayPlanTask } = buildPrisma({
      ownedTask: { ...taskRow(stretchingRef), dayPlan: planRow() },
      sessions: [sessionRow('2026-11-16T07:00:00Z')],
    });
    dayPlanTask.update.mockResolvedValue(taskRow(stretchingRef));

    const view = await service.updateTask('u1', 'task-1', { status: 'todo' });

    expect(dayPlanTask.update).toHaveBeenCalledWith({
      where: { id: 'task-1' },
      data: { status: 'TODO', completedAt: null },
    });
    expect(view.status).toBe('done');
  });

  it('leaves a plain Zadanie when its routine is deleted or archived', async () => {
    const { service, dayPlanTask } = buildPrisma({
      plan: planRow({ date: new Date(`${YESTERDAY}T00:00:00.000Z`) }),
      tasks: [taskRow(stretchingRef)],
      routines: [],
      sessions: [sessionRow('2026-11-15T18:00:00Z')],
    });

    const view = await service.getPlan('u1', YESTERDAY);

    expect(view.tasks).toEqual([
      expect.objectContaining({ id: 'task-1', ref: null, status: 'skipped' }),
    ]);
    expect(dayPlanTask.delete).not.toHaveBeenCalled();
  });

  it('copies the Odwołanie of a Zadanie cykliczne to its occurrences', async () => {
    const { service, dayPlanTask } = buildPrisma({
      templates: [templateRow(stretchingRef)],
    });

    await service.getPlan('u1', TOMORROW);

    expect(dayPlanTask.createMany).toHaveBeenCalledWith({
      data: [expect.objectContaining(stretchingRef)],
      skipDuplicates: true,
    });
  });

  it('adds a Zadanie with an Odwołanie only to a routine the user sees', async () => {
    const { service, dayPlanTask, routine } = buildPrisma();

    await service.addTask('u1', TODAY, {
      title: 'Rozciąganie wieczorne',
      ref: { kind: 'routine', id: 'stretch' },
    });
    expect(routine.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'stretch',
        archivedAt: null,
        OR: [{ userId: null }, { userId: 'u1' }],
      },
      select: { id: true },
    });
    expect(dayPlanTask.create).toHaveBeenCalledWith({
      data: expect.objectContaining(stretchingRef),
    });

    routine.findFirst.mockResolvedValue(null);
    dayPlanTask.create.mockClear();
    await expect(
      service.addTask('u1', TODAY, {
        title: 'x',
        ref: { kind: 'routine', id: 'foreign' },
      }),
    ).rejects.toThrow(NotFoundException);
    await expect(
      service.updateTask('u1', 'task-1', {
        ref: { kind: 'routine', id: 'foreign' },
      }),
    ).rejects.toThrow(NotFoundException);
    expect(dayPlanTask.create).not.toHaveBeenCalled();
    expect(dayPlanTask.update).not.toHaveBeenCalled();
  });

  it('drops an Odwołanie on ref: null', async () => {
    const { service, dayPlanTask } = buildPrisma({
      ownedTask: { ...taskRow(stretchingRef), dayPlan: planRow() },
    });

    await service.updateTask('u1', 'task-1', { ref: null });

    expect(dayPlanTask.update).toHaveBeenCalledWith({
      where: { id: 'task-1' },
      data: { refKind: null, refId: null },
    });
  });

  it('counts on the day axis Zadania done through their routine, stored or still to come', async () => {
    const { service, trainingSession } = buildPrisma({
      templates: [templateRow({ id: 'tpl-stretch', ...stretchingRef })],
      plans: [
        planRow({
          tasks: [
            {
              status: 'TODO',
              recurringTaskId: 'tpl-stretch',
              deletedAt: null,
              ...stretchingRef,
            },
          ],
        }),
      ],
      sessions: [
        sessionRow('2026-11-16T18:00:00Z'),
        sessionRow('2026-11-17T18:00:00Z'),
      ],
    });

    const days = await service.listDays('u1', TODAY, TOMORROW);

    expect(
      days.map(({ taskCount, doneCount }) => [taskCount, doneCount]),
    ).toEqual([
      [1, 1],
      // Tomorrow's occurrence is not materialized yet, but already done.
      [1, 1],
    ]);
    expect(trainingSession.findMany).toHaveBeenCalledTimes(1);
  });

  // endregion

  // region plan

  it('makes a plan Ułożony once, keeping the first moment', async () => {
    const { service, dayPlan } = buildPrisma({ plan: null });

    const view = await service.approve('u1', TOMORROW);

    expect(dayPlan.upsert).toHaveBeenCalled();
    expect(dayPlan.update).toHaveBeenCalledWith({
      where: { id: 'plan-1' },
      data: { plannedAt: NOW },
    });
    expect(view.plannedAt).toBe('2026-11-16T20:00:00.000Z');

    const planned = buildPrisma({ plan: planRow({ plannedAt: NOW }) });
    await planned.service.approve('u1', TOMORROW);
    expect(planned.dayPlan.update).not.toHaveBeenCalled();
  });

  // endregion

  // region tasks

  it('appends a one-off Zadanie with a trimmed title and blank note as null', async () => {
    const { service, dayPlanTask } = buildPrisma();

    await service.addTask('u1', TODAY, { title: '  Kupić mleko ', note: ' ' });

    expect(dayPlanTask.create).toHaveBeenCalledWith({
      data: {
        dayPlanId: 'plan-1',
        title: 'Kupić mleko',
        note: null,
        position: 3,
      },
    });
  });

  it('ticks a Zadanie with completedAt and unticks it clearing it', async () => {
    const { service, dayPlanTask } = buildPrisma();

    const done = await service.updateTask('u1', 'task-1', { status: 'done' });
    expect(done.status).toBe('done');
    expect(dayPlanTask.update).toHaveBeenLastCalledWith({
      where: { id: 'task-1' },
      data: { status: 'DONE', completedAt: NOW },
    });

    await service.updateTask('u1', 'task-1', { status: 'todo', note: null });
    expect(dayPlanTask.update).toHaveBeenLastCalledWith({
      where: { id: 'task-1' },
      data: { note: null, status: 'TODO', completedAt: null },
    });
  });

  it("refuses another user's Zadanie", async () => {
    const { service, dayPlanTask } = buildPrisma({ ownedTask: null });

    await expect(
      service.updateTask('u2', 'task-1', { title: 'x' }),
    ).rejects.toThrow(NotFoundException);
    await expect(service.removeTask('u2', 'task-1')).rejects.toThrow(
      NotFoundException,
    );
    expect(dayPlanTask.findFirst).toHaveBeenCalledWith({
      where: { id: 'task-1', deletedAt: null, dayPlan: { userId: 'u2' } },
      include: { dayPlan: true },
    });
    expect(dayPlanTask.update).not.toHaveBeenCalled();
    expect(dayPlanTask.delete).not.toHaveBeenCalled();
  });

  it('deletes a one-off but leaves a tombstone for an occurrence', async () => {
    const oneOff = buildPrisma();
    await oneOff.service.removeTask('u1', 'task-1');
    expect(oneOff.dayPlanTask.delete).toHaveBeenCalledWith({
      where: { id: 'task-1' },
    });

    const occurrence = buildPrisma({
      ownedTask: {
        ...taskRow({ recurringTaskId: 'tpl-1' }),
        dayPlan: planRow(),
      },
    });
    await occurrence.service.removeTask('u1', 'task-1');
    expect(occurrence.dayPlanTask.delete).not.toHaveBeenCalled();
    expect(occurrence.dayPlanTask.update).toHaveBeenCalledWith({
      where: { id: 'task-1' },
      data: { deletedAt: NOW },
    });
  });

  it('reorders a day only by a permutation of its Zadania', async () => {
    const tasks = [taskRow({ id: 'a' }), taskRow({ id: 'b', position: 1 })];
    const { service, $transaction, dayPlanTask } = buildPrisma({ tasks });

    await expect(
      service.reorder('u1', TODAY, { taskIds: ['b'] }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.reorder('u1', TODAY, { taskIds: ['b', 'foreign'] }),
    ).rejects.toThrow(BadRequestException);
    expect($transaction).not.toHaveBeenCalled();

    await service.reorder('u1', TODAY, { taskIds: ['b', 'a'] });
    expect($transaction).toHaveBeenCalledTimes(1);
    expect(dayPlanTask.update).toHaveBeenCalledWith({
      where: { id: 'b' },
      data: { position: 0 },
    });
    expect(dayPlanTask.update).toHaveBeenCalledWith({
      where: { id: 'a' },
      data: { position: 1 },
    });
  });

  it('has nothing to reorder on a day without a plan', async () => {
    const { service } = buildPrisma({ plan: null });

    await expect(
      service.reorder('u1', TOMORROW, { taskIds: [] }),
    ).rejects.toThrow(NotFoundException);
  });

  // endregion
});
