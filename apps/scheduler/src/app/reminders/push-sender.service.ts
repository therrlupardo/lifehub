import { Injectable, Logger } from '@nestjs/common';
import { sendNotification, setVapidDetails, WebPushError } from 'web-push';

/** How one push attempt ended: delivered to the push service, the
 * subscription is dead (404/410 — remove it) or any other failure. */
export type PushDeliveryOutcome = 'sent' | 'gone' | 'failed';

/** The stored keys of one device subscription. */
interface PushTarget {
  endpoint: string;
  p256dh: string;
  auth: string;
}

/** A reminder older than this is stale — the push service may drop it. */
const TIME_TO_LIVE_SECONDS = 60 * 60;

/**
 * Sends Web Push messages signed with the VAPID key pair from the environment
 * (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`). Missing or
 * invalid keys disable sending with a clear warning instead of crashing the
 * scheduler. No retries by design (ticket 006 — "głupi cron").
 */
@Injectable()
export class PushSender {
  private readonly logger = new Logger(PushSender.name);
  private readonly configured: boolean;

  constructor() {
    this.configured = this.configureVapid();
  }

  /** False when the VAPID keys are missing or invalid — nothing is sent. */
  isConfigured(): boolean {
    return this.configured;
  }

  async send(
    target: PushTarget,
    payload: string,
  ): Promise<PushDeliveryOutcome> {
    try {
      await sendNotification(
        {
          endpoint: target.endpoint,
          keys: { p256dh: target.p256dh, auth: target.auth },
        },
        payload,
        { TTL: TIME_TO_LIVE_SECONDS, urgency: 'high' },
      );
      return 'sent';
    } catch (error) {
      if (
        error instanceof WebPushError &&
        (error.statusCode === 404 || error.statusCode === 410)
      ) {
        return 'gone';
      }
      const status =
        error instanceof WebPushError ? ` (HTTP ${error.statusCode})` : '';
      this.logger.error(
        `Push to ${new URL(target.endpoint).host} failed${status}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return 'failed';
    }
  }

  private configureVapid(): boolean {
    const publicKey = process.env['VAPID_PUBLIC_KEY']?.trim();
    const privateKey = process.env['VAPID_PRIVATE_KEY']?.trim();
    const subject = process.env['VAPID_SUBJECT']?.trim();
    if (!publicKey || !privateKey || !subject) {
      this.logger.warn(
        'VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY / VAPID_SUBJECT are not all set — ' +
          'push reminders are DISABLED (see docs/notifications.md)',
      );
      return false;
    }
    try {
      setVapidDetails(subject, publicKey, privateKey);
      return true;
    } catch (error) {
      this.logger.warn(
        `Invalid VAPID configuration — push reminders are DISABLED: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return false;
    }
  }
}
