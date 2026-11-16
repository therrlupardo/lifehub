import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, PrismaService } from '@lifehub/database';
import {
  isNotificationKind,
  isNotificationTarget,
  isValidRhythm,
  NOTIFICATION_DEFAULT_RULES,
  type NotificationDefaultsModule,
  type NotificationKind,
  type NotificationRuleRequest,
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

/** PATCH fields that belong to one kind only. */
const KIND_FIELDS: Record<NotificationKind, readonly string[]> = {
  routine: ['routineId'],
  custom: ['title', 'body', 'target'],
  'morning-review': [],
  'evening-planning': [],
};

/**
 * CRUD of notification rules (#118). A rule is a pure notification-level
 * alarm: it never touches sessions, streaks or goals. Rules are owned
 * per-user; a routine rule's routine must be visible to the user (a shared
 * template or the user's own routine); a custom rule (#120) stores its
 * trimmed text, an empty Dopisek as `null`; the Plan dnia kinds (#126) only
 * their timing. A module's default rules are given once (`applyDefaults`).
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
    if (dto.kind === 'routine') {
      await this.assertRoutineVisible(userId, dto.routineId);
    }
    const rule = await this.prisma.notificationRule.create({
      data: this.ruleData(userId, dto),
      include: RULE_INCLUDE,
    });
    this.logger.log(`Created ${rule.kind} notification rule ${rule.id}`);
    return this.requireView(rule);
  }

  /**
   * Gives the user `module`'s default rules (#126) — the first time only.
   * The `NotificationDefaults` marker is written in the same transaction as
   * the rules, so a concurrent call (the insert waits on the first one's key)
   * or one after the user deleted the rules creates nothing. Returns whether
   * the rules were created now.
   */
  async applyDefaults(
    userId: string,
    module: NotificationDefaultsModule,
  ): Promise<boolean> {
    const created = await this.prisma.$transaction(async (transaction) => {
      const { count } = await transaction.notificationDefaults.createMany({
        data: [{ userId, module }],
        skipDuplicates: true,
      });
      if (!count) return false;
      await transaction.notificationRule.createMany({
        data: NOTIFICATION_DEFAULT_RULES[module].map((request) =>
          this.ruleData(userId, request),
        ),
      });
      return true;
    });
    if (created) {
      this.logger.log(`Created the ${module} default rules of user ${userId}`);
    }
    return created;
  }

  async update(
    userId: string,
    id: string,
    dto: UpdateNotificationRuleDto,
  ): Promise<NotificationRuleView> {
    const { kind } = await this.assertOwned(userId, id);
    this.assertFieldsOfKind(kind, dto);
    if (dto.routineId !== undefined) {
      await this.assertRoutineVisible(userId, dto.routineId);
    }
    const rule = await this.prisma.notificationRule.update({
      where: { id },
      data: {
        ...(dto.routineId !== undefined ? { routineId: dto.routineId } : {}),
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.body !== undefined ? { body: storedBody(dto.body) } : {}),
        ...(dto.target !== undefined ? { target: dto.target } : {}),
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

  /** The row of a new rule — the request's timing and its kind's own fields. */
  private ruleData(
    userId: string,
    request: NotificationRuleRequest,
  ): Prisma.NotificationRuleUncheckedCreateInput {
    const timing = {
      userId,
      kind: request.kind,
      rhythm: request.rhythm,
      time: request.time,
      enabled: request.enabled,
    };
    switch (request.kind) {
      case 'routine':
        return { ...timing, routineId: request.routineId };
      case 'custom':
        return {
          ...timing,
          title: request.title.trim(),
          body: storedBody(request.body),
          target: request.target,
        };
      case 'morning-review':
      case 'evening-planning':
        return timing;
    }
  }

  /** The caller's rule `id` (its kind), or 404. */
  private async assertOwned(
    userId: string,
    id: string,
  ): Promise<{ kind: string }> {
    const rule = await this.prisma.notificationRule.findFirst({
      where: { id, userId },
      select: { id: true, kind: true },
    });
    if (!rule) {
      throw new NotFoundException(`Notification rule ${id} not found`);
    }
    return rule;
  }

  /** A PATCH may only touch the stored kind's own fields. */
  private assertFieldsOfKind(
    kind: string,
    dto: UpdateNotificationRuleDto,
  ): void {
    const own = isNotificationKind(kind) ? KIND_FIELDS[kind] : [];
    const foreign = Object.values(KIND_FIELDS)
      .flat()
      .filter((field) => field in dto && !own.includes(field));
    if (foreign.length) {
      throw new BadRequestException(
        `Fields not of a ${kind} rule: ${foreign.join(', ')}`,
      );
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
      case 'custom':
        if (!rule.title || !isNotificationTarget(rule.target)) {
          this.logger.warn(
            `Skipping custom notification rule ${rule.id} without a title or a known target`,
          );
          return null;
        }
        return {
          id: rule.id,
          kind: rule.kind,
          title: rule.title,
          body: rule.body ?? '',
          target: rule.target,
          rhythm: rule.rhythm,
          time: rule.time,
          enabled: rule.enabled,
        };
      case 'morning-review':
      case 'evening-planning':
        return {
          id: rule.id,
          kind: rule.kind,
          rhythm: rule.rhythm,
          time: rule.time,
          enabled: rule.enabled,
        };
    }
  }
}

/** An empty Dopisek is stored as `null`. */
function storedBody(body: string): string | null {
  return body.trim() || null;
}
