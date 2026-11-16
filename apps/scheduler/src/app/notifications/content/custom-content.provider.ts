import { Injectable, Logger } from '@nestjs/common';
import type { NotificationRule } from '@lifehub/database';
import { isNotificationTarget, notificationTargetPath } from '@lifehub/domain';
import type {
  NotificationContent,
  NotificationContentProvider,
} from './notification-content-provider';

/** A Własne Przypomnienie is stale after 6 hours (#104). */
const TIME_TO_LIVE_SECONDS = 6 * 60 * 60;

/**
 * `custom` — a Własne Przypomnienie (#120): the static text of the rule —
 * Treść as the title, Dopisek as the body — and a tap opens the screen its
 * `target` names. Never suppressed.
 */
@Injectable()
export class CustomContentProvider implements NotificationContentProvider {
  readonly kind = 'custom';

  private readonly logger = new Logger(CustomContentProvider.name);

  timeToLiveSeconds(): number {
    return TIME_TO_LIVE_SECONDS;
  }

  tag(rule: NotificationRule): string {
    return `custom:${rule.id}`;
  }

  async content(rule: NotificationRule): Promise<NotificationContent | null> {
    if (!rule.title || !isNotificationTarget(rule.target)) {
      this.logger.warn(
        `Custom rule ${rule.id} has no title or an unknown target "${rule.target}" — skipping`,
      );
      return null;
    }
    return {
      title: rule.title,
      body: rule.body ?? '',
      url: notificationTargetPath(rule.target),
    };
  }
}
