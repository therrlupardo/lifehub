import { Module } from '@nestjs/common';
import { NotificationsController } from './notifications.controller';
import { NotificationRulesService } from './notification-rules.service';
import { PushSubscriptionsService } from './push-subscriptions.service';

/**
 * Web Push Przypomnienia (#20, #118): VAPID public key, device subscriptions
 * and `NotificationRule` CRUD. The quarter-hourly sending loop lives in the
 * separate scheduler service (`apps/scheduler`), which reads the same tables.
 */
@Module({
  controllers: [NotificationsController],
  providers: [PushSubscriptionsService, NotificationRulesService],
})
export class NotificationsModule {}
