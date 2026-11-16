import { Injectable } from '@nestjs/common';
import type { NotificationRule } from '@lifehub/database';
import { morningReviewText, notificationTargetPath } from '@lifehub/domain';
import { DayPlanReader } from './day-plan-reader';
import type {
  NotificationContent,
  NotificationContentProvider,
} from './notification-content-provider';
import { secondsUntilWallClock } from './time-to-live';

/** Poranny przegląd is stale at noon (#104). */
const STALE_AT = '12:00';

/** A rule set at or after 11:00 still lives an hour — enough for a phone
 * that is briefly offline — instead of (almost) nothing. */
const MINIMUM_TIME_TO_LIVE_SECONDS = 60 * 60;

/**
 * `morning-review` — Poranny przegląd (#126, decisions #105): "Dziś: N zadań"
 * with the titles still to do today, and a tap opens today's plan. Nothing to
 * do — no plan, an empty one, everything done — suppresses the push.
 */
@Injectable()
export class MorningReviewContentProvider implements NotificationContentProvider {
  readonly kind = 'morning-review';

  constructor(private readonly dayPlans: DayPlanReader) {}

  timeToLiveSeconds(rule: NotificationRule): number {
    return secondsUntilWallClock(
      rule.time,
      STALE_AT,
      MINIMUM_TIME_TO_LIVE_SECONDS,
    );
  }

  tag(): string {
    return this.kind;
  }

  async content(
    rule: NotificationRule,
    day: string,
  ): Promise<NotificationContent | null> {
    const text = morningReviewText(
      await this.dayPlans.titlesToDo(rule.userId, day),
    );
    return text && { ...text, url: notificationTargetPath('day-plan') };
  }
}
