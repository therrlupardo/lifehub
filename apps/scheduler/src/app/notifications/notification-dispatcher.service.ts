import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '@lifehub/database';
import {
  isNotificationRuleDue,
  isValidRhythm,
  notificationSlotAt,
} from '@lifehub/domain';
import { NotificationContentRegistry } from './content/notification-content-registry';
import { buildNotificationPayload } from './notification-payload';
import { PushSender } from './push-sender.service';

/**
 * The quarter-hourly notification loop (#118): every 15 minutes it takes the
 * enabled `NotificationRule`s whose time and Rytm match the current Polish
 * slot, asks the content provider of each rule's kind for the text (`null` =
 * no push) and sends it to every device of the rule's owner. No retries;
 * rule edits take effect from the next tick.
 */
@Injectable()
export class NotificationDispatcher {
  private readonly logger = new Logger(NotificationDispatcher.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly sender: PushSender,
    private readonly contents: NotificationContentRegistry,
  ) {}

  /** UTC quarters are Polish quarters; the slot maths handles DST. */
  @Cron('0 */15 * * * *', { name: 'notifications', timeZone: 'UTC' })
  async onQuarterHourTick(): Promise<void> {
    try {
      await this.dispatch(new Date());
    } catch (error) {
      this.logger.error(
        `Notification tick failed: ${error instanceof Error ? error.message : String(error)}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  /** Sends the notifications due at `tick`. */
  async dispatch(tick: Date): Promise<void> {
    if (!this.sender.isConfigured()) {
      this.logger.warn(
        'Push is not configured — skipping the notification tick',
      );
      return;
    }
    const slot = notificationSlotAt(tick);
    if (slot.times.length === 0) {
      this.logger.log('Repeated hour (DST fall-back) — already sent, skipping');
      return;
    }
    const rules = await this.prisma.notificationRule.findMany({
      where: { enabled: true, time: { in: slot.times } },
      include: { user: { select: { pushSubscriptions: true } } },
    });
    const due = rules.filter((rule) => {
      if (!isValidRhythm(rule.rhythm)) {
        this.logger.warn(`Rule ${rule.id} has a malformed rhythm — skipping`);
        return false;
      }
      return isNotificationRuleDue({ ...rule, rhythm: rule.rhythm }, slot);
    });
    this.logger.log(
      `Tick ${slot.day} ${slot.times.join('+')}: ${due.length} rule(s) due`,
    );

    const removed = new Set<string>();
    let sent = 0;
    for (const rule of due) {
      const provider = this.contents.providerFor(rule.kind);
      if (!provider) {
        this.logger.warn(
          `No content provider for kind "${rule.kind}" — skipping rule ${rule.id}`,
        );
        continue;
      }
      const content = await provider.content(rule, slot.day);
      if (!content) {
        this.logger.debug(
          `Rule ${rule.id} (${rule.kind}) suppressed by its provider`,
        );
        continue;
      }
      const payload = JSON.stringify(
        buildNotificationPayload(content, provider.tag(rule)),
      );
      const timeToLive = provider.timeToLiveSeconds(rule, slot.day);
      for (const subscription of rule.user.pushSubscriptions) {
        if (removed.has(subscription.id)) continue;
        const outcome = await this.sender.send(
          subscription,
          payload,
          timeToLive,
        );
        switch (outcome) {
          case 'sent':
            sent++;
            break;
          case 'gone':
            removed.add(subscription.id);
            await this.prisma.pushSubscription.deleteMany({
              where: { id: subscription.id },
            });
            this.logger.warn(
              `Removed expired push subscription ${subscription.id} (404/410)`,
            );
            break;
          case 'failed':
            // Already logged by the sender; no retries by design.
            break;
        }
      }
    }
    if (due.length) {
      this.logger.log(`Sent ${sent} push message(s)`);
    }
  }
}
