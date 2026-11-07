import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Prisma, PrismaService } from '@lifehub/database';
import type { ReminderRuleView } from '@lifehub/domain';
import type {
  CreateReminderRuleDto,
  UpdateReminderRuleDto,
} from './notifications.dto';

/** A rule as fetched for `ReminderRuleView` — with its routine's name. */
type RuleForView = Prisma.ReminderRuleGetPayload<{
  include: { routine: { select: { name: true } } };
}>;

const RULE_INCLUDE = { routine: { select: { name: true } } } as const;

/**
 * CRUD of reminder rules (ticket 006). A rule is a pure notification-level
 * alarm: it never touches sessions, streaks or goals. Rules are owned per-user;
 * the routine they point at must be visible to the user (a shared template or
 * the user's own routine).
 */
@Injectable()
export class ReminderRulesService {
  private readonly logger = new Logger(ReminderRulesService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** The user's rules, ordered by hour. */
  async list(userId: string): Promise<ReminderRuleView[]> {
    const rules = await this.prisma.reminderRule.findMany({
      where: { userId },
      include: RULE_INCLUDE,
      orderBy: [{ hour: 'asc' }, { createdAt: 'asc' }],
    });
    return rules.map((rule) => this.toView(rule));
  }

  async create(
    userId: string,
    dto: CreateReminderRuleDto,
  ): Promise<ReminderRuleView> {
    await this.assertRoutineVisible(userId, dto.routineId);
    const rule = await this.prisma.reminderRule.create({
      data: {
        userId,
        routineId: dto.routineId,
        daysOfWeek: dto.daysOfWeek,
        hour: dto.hour,
        enabled: dto.enabled,
      },
      include: RULE_INCLUDE,
    });
    this.logger.log(`Created reminder rule ${rule.id}`);
    return this.toView(rule);
  }

  async update(
    userId: string,
    id: string,
    dto: UpdateReminderRuleDto,
  ): Promise<ReminderRuleView> {
    await this.assertOwned(userId, id);
    if (dto.routineId !== undefined) {
      await this.assertRoutineVisible(userId, dto.routineId);
    }
    const rule = await this.prisma.reminderRule.update({
      where: { id },
      data: {
        ...(dto.routineId !== undefined ? { routineId: dto.routineId } : {}),
        ...(dto.daysOfWeek !== undefined ? { daysOfWeek: dto.daysOfWeek } : {}),
        ...(dto.hour !== undefined ? { hour: dto.hour } : {}),
        ...(dto.enabled !== undefined ? { enabled: dto.enabled } : {}),
      },
      include: RULE_INCLUDE,
    });
    this.logger.log(`Updated reminder rule ${id}`);
    return this.toView(rule);
  }

  async remove(userId: string, id: string): Promise<void> {
    await this.assertOwned(userId, id);
    await this.prisma.reminderRule.delete({ where: { id } });
    this.logger.log(`Deleted reminder rule ${id}`);
  }

  private async assertOwned(userId: string, id: string): Promise<void> {
    const rule = await this.prisma.reminderRule.findFirst({
      where: { id, userId },
      select: { id: true },
    });
    if (!rule) {
      throw new NotFoundException(`Reminder rule ${id} not found`);
    }
  }

  private async assertRoutineVisible(
    userId: string,
    routineId: string,
  ): Promise<void> {
    const routine = await this.prisma.routine.findFirst({
      where: {
        id: routineId,
        archivedAt: null,
        OR: [{ userId: null }, { userId }],
      },
      select: { id: true },
    });
    if (!routine) {
      throw new NotFoundException(`Routine ${routineId} not found`);
    }
  }

  private toView(rule: RuleForView): ReminderRuleView {
    return {
      id: rule.id,
      routineId: rule.routineId,
      routineName: rule.routine.name,
      daysOfWeek: rule.daysOfWeek,
      hour: rule.hour,
      enabled: rule.enabled,
    };
  }
}
