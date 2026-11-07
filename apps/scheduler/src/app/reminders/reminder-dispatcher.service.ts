import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '@lifehub/database';
import { isReminderDue, reminderSlotAt } from '@lifehub/domain';
import { PushSender } from './push-sender.service';
import { buildReminderNotification } from './reminder-notification';

/**
 * The hourly reminder loop (ticket 006): at every full hour it sends a Web
 * Push for each enabled `ReminderRule` matching the current Polish weekday and
 * hour, to every device of the rule's owner. A "dumb cron" on purpose — it
 * reads only `ReminderRule` + `Routine`, never sessions (no "already done"
 * suppression), and never retries. Rule edits take effect from the next tick.
 */
@Injectable()
export class ReminderDispatcher {
  private readonly logger = new Logger(ReminderDispatcher.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly sender: PushSender,
  ) {}

  /** Full UTC hours are full Polish hours; the slot maths handles DST. */
  @Cron('0 0 * * * *', { name: 'reminders', timeZone: 'UTC' })
  async onHourlyTick(): Promise<void> {
    try {
      await this.dispatch(new Date());
    } catch (error) {
      this.logger.error(
        `Reminder tick failed: ${error instanceof Error ? error.message : String(error)}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  /** Sends the reminders due at `tick`. */
  async dispatch(tick: Date): Promise<void> {
    if (!this.sender.isConfigured()) {
      this.logger.warn('Push is not configured — skipping the reminder tick');
      return;
    }
    const slot = reminderSlotAt(tick);
    if (slot.hours.length === 0) {
      this.logger.log('Repeated hour (DST fall-back) — already sent, skipping');
      return;
    }
    const rules = await this.prisma.reminderRule.findMany({
      where: { enabled: true, hour: { in: slot.hours } },
      include: {
        routine: {
          select: {
            id: true,
            name: true,
            items: {
              select: { sets: true, durationS: true, reps: true, restS: true },
            },
          },
        },
        user: { select: { pushSubscriptions: true } },
      },
    });
    const due = rules.filter((rule) => isReminderDue(rule, slot));
    this.logger.log(
      `Tick ${slot.hours.join('+')}:00 (weekday ${slot.weekday}): ${due.length} reminder(s) due`,
    );

    const removed = new Set<string>();
    let sent = 0;
    for (const rule of due) {
      const payload = JSON.stringify(buildReminderNotification(rule.routine));
      for (const subscription of rule.user.pushSubscriptions) {
        if (removed.has(subscription.id)) continue;
        const outcome = await this.sender.send(subscription, payload);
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
