import { Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@lifehub/database';
import type { NotificationRuleRequest } from '@lifehub/domain';
import { NotificationRulesService } from './notification-rules.service';

const ruleRow = (overrides: Record<string, unknown> = {}) => ({
  id: 'rule-1',
  userId: 'u1',
  kind: 'routine',
  routineId: 'r1',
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
        'ownedRule' in over ? over.ownedRule : { id: 'rule-1' },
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
      ],
    });
    const service = new NotificationRulesService(prisma);

    await expect(service.list('u1')).resolves.toEqual([expectedView]);
    expect(Logger.prototype.warn).toHaveBeenCalledTimes(2);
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
      select: { id: true },
    });
    expect(notificationRule.update).not.toHaveBeenCalled();
    expect(notificationRule.delete).not.toHaveBeenCalled();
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
