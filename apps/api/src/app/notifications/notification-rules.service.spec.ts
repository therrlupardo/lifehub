import { BadRequestException, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@lifehub/database';
import type { NotificationRuleRequest } from '@lifehub/domain';
import { NotificationRulesService } from './notification-rules.service';

const ruleRow = (overrides: Record<string, unknown> = {}) => ({
  id: 'rule-1',
  userId: 'u1',
  kind: 'routine',
  routineId: 'r1',
  title: null,
  body: null,
  target: null,
  rhythm: { type: 'weekdays', weekdays: [0, 2] },
  time: '08:15',
  enabled: true,
  createdAt: new Date('2026-11-01T10:00:00Z'),
  routine: { name: 'Poranne rozciąganie' },
  ...overrides,
});

const buildPrisma = (
  over: {
    ownedRule?: unknown;
    visibleRoutine?: unknown;
    rows?: unknown[];
  } = {},
) => {
  const notificationRule = {
    findMany: jest.fn().mockResolvedValue(over.rows ?? [ruleRow()]),
    findFirst: jest
      .fn()
      .mockResolvedValue(
        'ownedRule' in over
          ? over.ownedRule
          : { id: 'rule-1', kind: 'routine' },
      ),
    create: jest.fn().mockResolvedValue(ruleRow()),
    update: jest.fn().mockResolvedValue(ruleRow({ enabled: false })),
    delete: jest.fn().mockResolvedValue(ruleRow()),
  };
  const routine = {
    findFirst: jest
      .fn()
      .mockResolvedValue(
        'visibleRoutine' in over ? over.visibleRoutine : { id: 'r1' },
      ),
  };
  return {
    prisma: { notificationRule, routine } as unknown as PrismaService,
    notificationRule,
    routine,
  };
};

const expectedView = {
  id: 'rule-1',
  kind: 'routine',
  routineId: 'r1',
  routineName: 'Poranne rozciąganie',
  rhythm: { type: 'weekdays', weekdays: [0, 2] },
  time: '08:15',
  enabled: true,
};

const customRow = ruleRow({
  id: 'custom-1',
  kind: 'custom',
  routineId: null,
  routine: null,
  title: 'Podlej kwiaty',
  body: null,
  target: 'day-plan',
  rhythm: { type: 'weekdays', weekdays: [5] },
  time: '10:00',
});

const customView = {
  id: 'custom-1',
  kind: 'custom',
  title: 'Podlej kwiaty',
  body: '',
  target: 'day-plan',
  rhythm: { type: 'weekdays', weekdays: [5] },
  time: '10:00',
  enabled: true,
};

const request: NotificationRuleRequest = {
  kind: 'routine',
  routineId: 'r1',
  rhythm: { type: 'monthDays', days: [1, 'last'] },
  time: '20:45',
  enabled: true,
};

describe('NotificationRulesService', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it("lists the caller's rules with routine names, ordered by time", async () => {
    const { prisma, notificationRule } = buildPrisma();
    const service = new NotificationRulesService(prisma);

    await expect(service.list('u1')).resolves.toEqual([expectedView]);
    expect(notificationRule.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'u1' },
        orderBy: [{ time: 'asc' }, { createdAt: 'asc' }],
      }),
    );
  });

  it('filters the list by kind', async () => {
    const { prisma, notificationRule } = buildPrisma();
    const service = new NotificationRulesService(prisma);

    await service.list('u1', 'routine');

    expect(notificationRule.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'u1', kind: 'routine' } }),
    );
  });

  it('leaves out, with a warning, rows it cannot represent', async () => {
    const { prisma } = buildPrisma({
      rows: [
        ruleRow(),
        ruleRow({ id: 'future', kind: 'finance-monthly' }),
        ruleRow({ id: 'broken', rhythm: { type: 'everyNWeeks' } }),
        ruleRow({ id: 'no-target', kind: 'custom', title: 'X', target: '/x' }),
      ],
    });
    const service = new NotificationRulesService(prisma);

    await expect(service.list('u1')).resolves.toEqual([expectedView]);
    expect(Logger.prototype.warn).toHaveBeenCalledTimes(3);
  });

  it('creates a routine rule for a visible routine, owned by the caller', async () => {
    const { prisma, notificationRule, routine } = buildPrisma();
    const service = new NotificationRulesService(prisma);

    const view = await service.create('u1', request);

    expect(view).toEqual(expectedView);
    expect(routine.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'r1',
        archivedAt: null,
        OR: [{ userId: null }, { userId: 'u1' }],
      },
      select: { id: true },
    });
    expect(notificationRule.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          userId: 'u1',
          kind: 'routine',
          routineId: 'r1',
          rhythm: { type: 'monthDays', days: [1, 'last'] },
          time: '20:45',
          enabled: true,
        },
      }),
    );
  });

  it('refuses a routine the caller cannot see', async () => {
    const { prisma, notificationRule } = buildPrisma({ visibleRoutine: null });
    const service = new NotificationRulesService(prisma);

    await expect(
      service.create('u1', { ...request, routineId: 'foreign' }),
    ).rejects.toThrow(NotFoundException);
    expect(notificationRule.create).not.toHaveBeenCalled();
  });

  it('updates only the fields sent', async () => {
    const { prisma, notificationRule, routine } = buildPrisma();
    const service = new NotificationRulesService(prisma);

    const view = await service.update('u1', 'rule-1', { enabled: false });

    expect(view.enabled).toBe(false);
    expect(routine.findFirst).not.toHaveBeenCalled();
    expect(notificationRule.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'rule-1' },
        data: { enabled: false },
      }),
    );
  });

  it('checks a new routine on update', async () => {
    const { prisma, notificationRule } = buildPrisma({ visibleRoutine: null });
    const service = new NotificationRulesService(prisma);

    await expect(
      service.update('u1', 'rule-1', { routineId: 'foreign' }),
    ).rejects.toThrow(NotFoundException);
    expect(notificationRule.update).not.toHaveBeenCalled();
  });

  it("does not update or delete another user's rule", async () => {
    const { prisma, notificationRule } = buildPrisma({ ownedRule: null });
    const service = new NotificationRulesService(prisma);

    await expect(
      service.update('u2', 'rule-1', { time: '09:00' }),
    ).rejects.toThrow(NotFoundException);
    await expect(service.remove('u2', 'rule-1')).rejects.toThrow(
      NotFoundException,
    );
    expect(notificationRule.findFirst).toHaveBeenCalledWith({
      where: { id: 'rule-1', userId: 'u2' },
      select: { id: true, kind: true },
    });
    expect(notificationRule.update).not.toHaveBeenCalled();
    expect(notificationRule.delete).not.toHaveBeenCalled();
  });

  it('creates a custom rule with trimmed text and no routine', async () => {
    const { prisma, notificationRule, routine } = buildPrisma();
    notificationRule.create.mockResolvedValue(customRow);
    const service = new NotificationRulesService(prisma);

    const view = await service.create('u1', {
      kind: 'custom',
      title: '  Podlej kwiaty ',
      body: '   ',
      target: 'day-plan',
      rhythm: { type: 'weekdays', weekdays: [5] },
      time: '10:00',
      enabled: true,
    });

    expect(view).toEqual(customView);
    expect(routine.findFirst).not.toHaveBeenCalled();
    expect(notificationRule.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          userId: 'u1',
          kind: 'custom',
          title: 'Podlej kwiaty',
          body: null,
          target: 'day-plan',
          rhythm: { type: 'weekdays', weekdays: [5] },
          time: '10:00',
          enabled: true,
        },
      }),
    );
  });

  it('lists a custom rule with an empty Dopisek as ""', async () => {
    const { prisma } = buildPrisma({ rows: [customRow] });
    const service = new NotificationRulesService(prisma);

    await expect(service.list('u1', 'custom')).resolves.toEqual([customView]);
  });

  it("updates a custom rule's text and target", async () => {
    const { prisma, notificationRule } = buildPrisma({
      ownedRule: { id: 'custom-1', kind: 'custom' },
    });
    notificationRule.update.mockResolvedValue({
      ...customRow,
      body: 'Te na parapecie',
    });
    const service = new NotificationRulesService(prisma);

    const view = await service.update('u1', 'custom-1', {
      title: 'Podlej kwiaty',
      body: ' Te na parapecie ',
      target: 'goals',
    });

    expect(view).toEqual({ ...customView, body: 'Te na parapecie' });
    expect(notificationRule.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          title: 'Podlej kwiaty',
          body: 'Te na parapecie',
          target: 'goals',
        },
      }),
    );
  });

  it("refuses another kind's fields on update", async () => {
    const custom = buildPrisma({
      ownedRule: { id: 'custom-1', kind: 'custom' },
    });
    await expect(
      new NotificationRulesService(custom.prisma).update('u1', 'custom-1', {
        routineId: 'r1',
      }),
    ).rejects.toThrow(BadRequestException);

    const routine = buildPrisma();
    await expect(
      new NotificationRulesService(routine.prisma).update('u1', 'rule-1', {
        title: 'Podlej kwiaty',
      }),
    ).rejects.toThrow(BadRequestException);
    expect(custom.notificationRule.update).not.toHaveBeenCalled();
    expect(routine.notificationRule.update).not.toHaveBeenCalled();
  });

  it('deletes an owned rule', async () => {
    const { prisma, notificationRule } = buildPrisma();
    const service = new NotificationRulesService(prisma);

    await service.remove('u1', 'rule-1');

    expect(notificationRule.delete).toHaveBeenCalledWith({
      where: { id: 'rule-1' },
    });
  });
});
