import { Injectable } from '@nestjs/common';
import type { NotificationRule } from '@lifehub/database';
import { eveningPlanningText, shiftCalendarDay } from '@lifehub/domain';
import { DayPlanReader } from './day-plan-reader';
import type {
  NotificationContent,
  NotificationContentProvider,
} from './notification-content-provider';
import { secondsUntilWallClock } from './time-to-live';

/** Wieczorne planowanie is stale at midnight — "jutro" becomes "dziś" (#104). */
const STALE_AT = '24:00';

/** The latest rule (23:45) lives one scheduler slot. */
const MINIMUM_TIME_TO_LIVE_SECONDS = 15 * 60;

/** The Wieczorne planowanie wizard (#123). */
const EVENING_PLANNING_PATH = '/day-plan/evening';

/**
 * `evening-planning` — Wieczorne planowanie (#126, decisions #105): "Ułóż
 * plan na jutro", with the number of Nadrobienie suggestions for tomorrow,
 * and a tap opens the wizard. Suppressed when tomorrow is already Ułożony.
 */
@Injectable()
export class EveningPlanningContentProvider implements NotificationContentProvider {
  readonly kind = 'evening-planning';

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
    const tomorrow = shiftCalendarDay(day, 1);
    if (await this.dayPlans.isPlanned(rule.userId, tomorrow)) return null;
    const catchUpCount = await this.dayPlans.catchUpCount(
      rule.userId,
      tomorrow,
      day,
    );
    return { ...eveningPlanningText(catchUpCount), url: EVENING_PLANNING_PATH };
  }
}
