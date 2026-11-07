import { Module } from '@nestjs/common';
import { NotificationsController } from './notifications.controller';
import { PushSubscriptionsService } from './push-subscriptions.service';
import { ReminderRulesService } from './reminder-rules.service';

/**
 * Web Push reminders (ticket 006 / #20): VAPID public key, device
 * subscriptions and `ReminderRule` CRUD. The hourly sending loop lives in the
 * separate scheduler service (`apps/scheduler`), which reads the same tables.
 */
@Module({
  controllers: [NotificationsController],
  providers: [PushSubscriptionsService, ReminderRulesService],
})
export class NotificationsModule {}
