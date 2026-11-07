import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '@lifehub/database';
import { ReminderRulesService } from './reminder-rules.service';

const ruleRow = (overrides: Record<string, unknown> = {}) => ({
  id: 'rule-1',
  userId: 'u1',
  routineId: 'r1',
  daysOfWeek: 127,
  hour: 8,
  enabled: true,
  createdAt: new Date('2026-11-01T10:00:00Z'),
  routine: { name: 'Poranne rozciąganie' },
  ...overrides,
});

const buildPrisma = (
  over: { ownedRule?: unknown; visibleRoutine?: unknown } = {},
) => {
  const reminderRule = {
    findMany: jest.fn().mockResolvedValue([ruleRow()]),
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
    prisma: { reminderRule, routine } as unknown as PrismaService,
    reminderRule,
    routine,
  };
};

const expectedView = {
  id: 'rule-1',
  routineId: 'r1',
  routineName: 'Poranne rozciąganie',
  daysOfWeek: 127,
  hour: 8,
  enabled: true,
};

describe('ReminderRulesService', () => {
  it("lists the caller's rules with routine names, ordered by hour", async () => {
    const { prisma, reminderRule } = buildPrisma();
    const service = new ReminderRulesService(prisma);

    await expect(service.list('u1')).resolves.toEqual([expectedView]);
    expect(reminderRule.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'u1' },
        orderBy: [{ hour: 'asc' }, { createdAt: 'asc' }],
      }),
    );
  });

  it('creates a rule for a visible routine, owned by the caller', async () => {
    const { prisma, reminderRule, routine } = buildPrisma();
    const service = new ReminderRulesService(prisma);

    const view = await service.create('u1', {
      routineId: 'r1',
      daysOfWeek: 127,
      hour: 8,
      enabled: true,
    });

    expect(view).toEqual(expectedView);
    expect(routine.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'r1',
        archivedAt: null,
        OR: [{ userId: null }, { userId: 'u1' }],
      },
      select: { id: true },
    });
    expect(reminderRule.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          userId: 'u1',
          routineId: 'r1',
          daysOfWeek: 127,
          hour: 8,
          enabled: true,
        },
      }),
    );
  });

  it('refuses a routine the caller cannot see', async () => {
    const { prisma, reminderRule } = buildPrisma({ visibleRoutine: null });
    const service = new ReminderRulesService(prisma);

    await expect(
      service.create('u1', {
        routineId: 'foreign',
        daysOfWeek: 1,
        hour: 8,
        enabled: true,
      }),
    ).rejects.toThrow(NotFoundException);
    expect(reminderRule.create).not.toHaveBeenCalled();
  });

  it('updates only the fields sent', async () => {
    const { prisma, reminderRule, routine } = buildPrisma();
    const service = new ReminderRulesService(prisma);

    const view = await service.update('u1', 'rule-1', { enabled: false });

    expect(view.enabled).toBe(false);
    expect(routine.findFirst).not.toHaveBeenCalled();
    expect(reminderRule.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'rule-1' },
        data: { enabled: false },
      }),
    );
  });

  it("does not update or delete another user's rule", async () => {
    const { prisma, reminderRule } = buildPrisma({ ownedRule: null });
    const service = new ReminderRulesService(prisma);

    await expect(service.update('u2', 'rule-1', { hour: 9 })).rejects.toThrow(
      NotFoundException,
    );
    await expect(service.remove('u2', 'rule-1')).rejects.toThrow(
      NotFoundException,
    );
    expect(reminderRule.findFirst).toHaveBeenCalledWith({
      where: { id: 'rule-1', userId: 'u2' },
      select: { id: true },
    });
    expect(reminderRule.update).not.toHaveBeenCalled();
    expect(reminderRule.delete).not.toHaveBeenCalled();
  });

  it('deletes an owned rule', async () => {
    const { prisma, reminderRule } = buildPrisma();
    const service = new ReminderRulesService(prisma);

    await service.remove('u1', 'rule-1');

    expect(reminderRule.delete).toHaveBeenCalledWith({
      where: { id: 'rule-1' },
    });
  });
});
