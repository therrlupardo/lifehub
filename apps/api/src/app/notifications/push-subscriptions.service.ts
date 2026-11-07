import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@lifehub/database';
import type { PushSubscriptionDto } from './notifications.dto';

/**
 * Web Push device registry (ticket 006). Exposes the VAPID public key the
 * browser subscribes with and stores one row per device endpoint. Sending
 * lives in the scheduler service; the API never needs the private key.
 */
@Injectable()
export class PushSubscriptionsService {
  private readonly logger = new Logger(PushSubscriptionsService.name);
  private readonly publicKey: string | null;

  constructor(private readonly prisma: PrismaService) {
    this.publicKey = process.env['VAPID_PUBLIC_KEY']?.trim() || null;
    if (!this.publicKey) {
      this.logger.warn(
        'VAPID_PUBLIC_KEY is not set — devices cannot enable push reminders ' +
          '(see docs/notifications.md for generating the keys)',
      );
    }
  }

  /** The VAPID public key, or `null` when push is not configured. */
  vapidPublicKey(): string | null {
    return this.publicKey;
  }

  /** Registers (or re-registers) a device; an endpoint moves to the caller. */
  async register(userId: string, dto: PushSubscriptionDto): Promise<void> {
    const keys = { p256dh: dto.keys.p256dh, auth: dto.keys.auth };
    await this.prisma.pushSubscription.upsert({
      where: { endpoint: dto.endpoint },
      update: { userId, ...keys },
      create: { userId, endpoint: dto.endpoint, ...keys },
    });
    this.logger.log(`Registered a push subscription for user ${userId}`);
  }

  /** Forgets one of the caller's devices; unknown endpoints are a no-op. */
  async unregister(userId: string, endpoint: string): Promise<void> {
    const { count } = await this.prisma.pushSubscription.deleteMany({
      where: { userId, endpoint },
    });
    this.logger.log(`Removed ${count} push subscription(s) for user ${userId}`);
  }
}
