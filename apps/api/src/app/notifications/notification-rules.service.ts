import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Prisma, PrismaService } from '@lifehub/database';
import {
  isNotificationKind,
  isValidRhythm,
  type NotificationKind,
  type NotificationRuleView,
} from '@lifehub/domain';
import type {
  CreateNotificationRuleDto,
  UpdateNotificationRuleDto,
} from './notifications.dto';

/** A rule as fetched for `NotificationRuleView` — with its routine's name. */
type RuleForView = Prisma.NotificationRuleGetPayload<{
  include: { routine: { select: { name: true } } };
}>;

const RULE_INCLUDE = { routine: { select: { name: true } } } as const;

/**
 * CRUD of notification rules (#118). A rule is a pure notification-level
 * alarm: it never touches sessions, streaks or goals. Rules are owned
 * per-user; a routine rule's routine must be visible to the user (a shared
 * template or the user's own routine).
 */
@Injectable()
export class NotificationRulesService {
  private readonly logger = new Logger(NotificationRulesService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** The user's rules — optionally of one kind — ordered by time. */
  async list(
    userId: string,
    kind?: NotificationKind,
  ): Promise<NotificationRuleView[]> {
    const rules = await this.prisma.notificationRule.findMany({
      where: { userId, ...(kind ? { kind } : {}) },
      include: RULE_INCLUDE,
      orderBy: [{ time: 'asc' }, { createdAt: 'asc' }],
    });
    return rules.flatMap((rule) => this.toView(rule) ?? []);
  }

  async create(
    userId: string,
    dto: CreateNotificationRuleDto,
  ): Promise<NotificationRuleView> {
    await this.assertRoutineVisible(userId, dto.routineId);
    const rule = await this.prisma.notificationRule.create({
      data: {
        userId,
        kind: dto.kind,
        routineId: dto.routineId,
        rhythm: dto.rhythm,
        time: dto.time,
        enabled: dto.enabled,
      },
      include: RULE_INCLUDE,
    });
    this.logger.log(`Created ${rule.kind} notification rule ${rule.id}`);
    return this.requireView(rule);
  }

  async update(
    userId: string,
    id: string,
    dto: UpdateNotificationRuleDto,
  ): Promise<NotificationRuleView> {
    await this.assertOwned(userId, id);
    if (dto.routineId !== undefined) {
      await this.assertRoutineVisible(userId, dto.routineId);
    }
    const rule = await this.prisma.notificationRule.update({
      where: { id },
      data: {
        ...(dto.routineId !== undefined ? { routineId: dto.routineId } : {}),
        ...(dto.rhythm !== undefined ? { rhythm: dto.rhythm } : {}),
        ...(dto.time !== undefined ? { time: dto.time } : {}),
        ...(dto.enabled !== undefined ? { enabled: dto.enabled } : {}),
      },
      include: RULE_INCLUDE,
    });
    this.logger.log(`Updated notification rule ${id}`);
    return this.requireView(rule);
  }

  async remove(userId: string, id: string): Promise<void> {
    await this.assertOwned(userId, id);
    await this.prisma.notificationRule.delete({ where: { id } });
    this.logger.log(`Deleted notification rule ${id}`);
  }

  private async assertOwned(userId: string, id: string): Promise<void> {
    const rule = await this.prisma.notificationRule.findFirst({
      where: { id, userId },
      select: { id: true },
    });
    if (!rule) {
      throw new NotFoundException(`Notification rule ${id} not found`);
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

  /** The view of a row just written — it passed validation, so it maps. */
  private requireView(rule: RuleForView): NotificationRuleView {
    const view = this.toView(rule);
    if (!view) {
      throw new Error(`Notification rule ${rule.id} was stored malformed`);
    }
    return view;
  }

  /** The wire view of a stored rule; `null` (logged) for a row this API
   * version cannot represent — an unknown kind or a malformed Rytm. */
  private toView(rule: RuleForView): NotificationRuleView | null {
    if (!isNotificationKind(rule.kind) || !isValidRhythm(rule.rhythm)) {
      this.logger.warn(
        `Skipping notification rule ${rule.id}: unknown kind "${rule.kind}" or malformed rhythm`,
      );
      return null;
    }
    switch (rule.kind) {
      case 'routine':
        if (!rule.routineId || !rule.routine) {
          this.logger.warn(
            `Skipping routine notification rule ${rule.id} without a routine`,
          );
          return null;
        }
        return {
          id: rule.id,
          kind: rule.kind,
          routineId: rule.routineId,
          routineName: rule.routine.name,
          rhythm: rule.rhythm,
          time: rule.time,
          enabled: rule.enabled,
        };
    }
  }
}
