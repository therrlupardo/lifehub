import { Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@lifehub/database';
import { RecurringTasksService } from './recurring-tasks.service';
import type { TaskRefResolver } from './task-ref-resolver';
import { TaskRefResolverRegistry } from './task-ref-resolver.registry';

const NOW = new Date('2026-11-16T10:00:00Z');

const templateRow = (overrides: Record<string, unknown> = {}) => ({
  id: 'tpl-1',
  userId: 'u1',
  title: 'Rozciąganie',
  note: null,
  rhythm: { type: 'weekdays', weekdays: [0, 2] },
  active: true,
  deletedAt: null,
  refKind: null,
  refId: null,
  createdAt: NOW,
  ...overrides,
});

/** Only routine "stretch" is visible to the user. */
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
            doneDays: new Set<string>(),
          },
        ]),
    ),
  isAvailable: async (userId, id) => id === 'stretch',
};

const buildService = (over: { rows?: unknown[]; owned?: unknown } = {}) => {
  const recurringTask = {
    findMany: jest.fn().mockResolvedValue(over.rows ?? [templateRow()]),
    findFirst: jest
      .fn()
      .mockResolvedValue('owned' in over ? over.owned : { id: 'tpl-1' }),
    create: jest
      .fn()
      .mockImplementation(({ data }) => Promise.resolve(templateRow(data))),
    update: jest
      .fn()
      .mockImplementation(({ data }) => Promise.resolve(templateRow(data))),
  };
  return {
    service: new RecurringTasksService(
      { recurringTask } as unknown as PrismaService,
      new TaskRefResolverRegistry([routineResolver]),
    ),
    recurringTask,
  };
};

const expectedView = {
  id: 'tpl-1',
  title: 'Rozciąganie',
  note: null,
  rhythm: { type: 'weekdays', weekdays: [0, 2] },
  active: true,
  ref: null,
};

describe('RecurringTasksService', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(NOW);
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("lists the caller's live templates, leaving out malformed ones with a warning", async () => {
    const { service, recurringTask } = buildService({
      rows: [
        templateRow(),
        templateRow({ id: 'broken', rhythm: { type: 'x' } }),
      ],
    });

    await expect(service.list('u1')).resolves.toEqual([expectedView]);
    expect(recurringTask.findMany).toHaveBeenCalledWith({
      where: { userId: 'u1', deletedAt: null },
      orderBy: { createdAt: 'asc' },
    });
    expect(Logger.prototype.warn).toHaveBeenCalledTimes(1);
  });

  it('creates an active template by default, owned by the caller', async () => {
    const { service, recurringTask } = buildService();

    await service.create('u1', {
      title: ' Rozciąganie ',
      rhythm: { type: 'weekdays', weekdays: [0, 2] },
    });

    expect(recurringTask.create).toHaveBeenCalledWith({
      data: {
        userId: 'u1',
        title: 'Rozciąganie',
        note: null,
        rhythm: { type: 'weekdays', weekdays: [0, 2] },
        active: true,
      },
    });
  });

  it('updates only the fields sent', async () => {
    const { service, recurringTask } = buildService();

    const view = await service.update('u1', 'tpl-1', { active: false });

    expect(view.active).toBe(false);
    expect(recurringTask.update).toHaveBeenCalledWith({
      where: { id: 'tpl-1' },
      data: { active: false },
    });
  });

  it('sets an Odwołanie to a visible routine and shows it resolved', async () => {
    const { service, recurringTask } = buildService();

    const view = await service.create('u1', {
      title: 'Rozciąganie wieczorne',
      rhythm: { type: 'daily' },
      ref: { kind: 'routine', id: 'stretch' },
    });

    expect(recurringTask.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ refKind: 'routine', refId: 'stretch' }),
    });
    expect(view.ref).toEqual({
      kind: 'routine',
      id: 'stretch',
      title: 'Rozciąganie wieczorne',
      url: '/training/routines/stretch',
    });

    await expect(
      service.update('u1', 'tpl-1', {
        ref: { kind: 'routine', id: 'foreign' },
      }),
    ).rejects.toThrow(NotFoundException);
    expect(recurringTask.update).not.toHaveBeenCalled();
  });

  it('lists a template whose routine is gone without its Odwołanie', async () => {
    const { service } = buildService({
      rows: [templateRow({ refKind: 'routine', refId: 'deleted' })],
    });

    await expect(service.list('u1')).resolves.toEqual([expectedView]);
  });

  it('retires a template softly — its occurrences keep pointing at it', async () => {
    const { service, recurringTask } = buildService();

    await service.remove('u1', 'tpl-1');

    expect(recurringTask.update).toHaveBeenCalledWith({
      where: { id: 'tpl-1' },
      data: { deletedAt: NOW },
    });
  });

  it("does not touch another user's or a deleted template", async () => {
    const { service, recurringTask } = buildService({ owned: null });

    await expect(service.update('u2', 'tpl-1', { title: 'x' })).rejects.toThrow(
      NotFoundException,
    );
    await expect(service.remove('u2', 'tpl-1')).rejects.toThrow(
      NotFoundException,
    );
    expect(recurringTask.findFirst).toHaveBeenCalledWith({
      where: { id: 'tpl-1', userId: 'u2', deletedAt: null },
      select: { id: true },
    });
    expect(recurringTask.update).not.toHaveBeenCalled();
  });
});
