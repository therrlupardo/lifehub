import { Injectable, Logger } from '@nestjs/common';
import { type NotificationRule, PrismaService } from '@lifehub/database';
import {
  formatRoutineSummary,
  reminderTargetPath,
  routineSummary,
} from '@lifehub/domain';
import type {
  NotificationContent,
  NotificationContentProvider,
} from './notification-content-provider';

/** A routine reminder is stale after 6 hours (#104). */
const TIME_TO_LIVE_SECONDS = 6 * 60 * 60;

/**
 * `routine` — a reminder to start one training routine (ticket 006): title =
 * routine name, body = its summary line, a tap opens the routine's
 * session-start screen. Never suppressed ("głupi cron" — no "already done").
 */
@Injectable()
export class RoutineContentProvider implements NotificationContentProvider {
  readonly kind = 'routine';

  private readonly logger = new Logger(RoutineContentProvider.name);

  constructor(private readonly prisma: PrismaService) {}

  timeToLiveSeconds(): number {
    return TIME_TO_LIVE_SECONDS;
  }

  tag(rule: NotificationRule): string {
    return `routine:${rule.routineId}`;
  }

  async content(rule: NotificationRule): Promise<NotificationContent | null> {
    if (!rule.routineId) {
      this.logger.warn(`Routine rule ${rule.id} has no routine — skipping`);
      return null;
    }
    const routine = await this.prisma.routine.findFirst({
      where: { id: rule.routineId, archivedAt: null },
      select: {
        id: true,
        name: true,
        items: {
          select: { sets: true, durationS: true, reps: true, restS: true },
        },
      },
    });
    if (!routine) {
      this.logger.warn(
        `Routine ${rule.routineId} of rule ${rule.id} is gone or archived — skipping`,
      );
      return null;
    }
    return {
      title: routine.name,
      body: formatRoutineSummary(routineSummary(routine.items)),
      url: reminderTargetPath(routine.id),
    };
  }
}
