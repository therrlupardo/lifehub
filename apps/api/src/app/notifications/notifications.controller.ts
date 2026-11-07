import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import type { ReminderRuleView, VapidPublicKeyView } from '@lifehub/domain';
import { CurrentUser } from '../auth/current-user.decorator';
import {
  type CreateReminderRuleDto,
  type PushSubscriptionDto,
  type PushUnsubscribeDto,
  type UpdateReminderRuleDto,
  validateCreateReminderRule,
  validatePushSubscription,
  validatePushUnsubscribe,
  validateUpdateReminderRule,
} from './notifications.dto';
import { PushSubscriptionsService } from './push-subscriptions.service';
import { ReminderRulesService } from './reminder-rules.service';

/** Web Push reminders (ticket 006 / #20): device registration and rule CRUD. */
@Controller('notifications')
export class NotificationsController {
  constructor(
    private readonly subscriptions: PushSubscriptionsService,
    private readonly rules: ReminderRulesService,
  ) {}

  // region push subscriptions

  /** The VAPID public key this device subscribes with (`null` = not configured). */
  @Get('vapid-public-key')
  vapidPublicKey(): VapidPublicKeyView {
    return { publicKey: this.subscriptions.vapidPublicKey() };
  }

  /** Registers this device's push subscription for the caller (idempotent). */
  @Post('subscriptions')
  @HttpCode(204)
  async subscribe(
    @CurrentUser() userId: string,
    @Body() dto: PushSubscriptionDto,
  ): Promise<void> {
    validatePushSubscription(dto);
    await this.subscriptions.register(userId, dto);
  }

  /** Forgets this device's push subscription. */
  @Delete('subscriptions')
  @HttpCode(204)
  async unsubscribe(
    @CurrentUser() userId: string,
    @Body() dto: PushUnsubscribeDto,
  ): Promise<void> {
    validatePushUnsubscribe(dto);
    await this.subscriptions.unregister(userId, dto.endpoint);
  }

  // endregion

  // region reminder rules

  @Get('reminders')
  async listReminders(
    @CurrentUser() userId: string,
  ): Promise<ReminderRuleView[]> {
    return this.rules.list(userId);
  }

  @Post('reminders')
  async createReminder(
    @CurrentUser() userId: string,
    @Body() dto: CreateReminderRuleDto,
  ): Promise<ReminderRuleView> {
    validateCreateReminderRule(dto);
    return this.rules.create(userId, dto);
  }

  @Patch('reminders/:id')
  async updateReminder(
    @CurrentUser() userId: string,
    @Param('id') id: string,
    @Body() dto: UpdateReminderRuleDto,
  ): Promise<ReminderRuleView> {
    validateUpdateReminderRule(dto);
    return this.rules.update(userId, id, dto);
  }

  @Delete('reminders/:id')
  @HttpCode(204)
  async removeReminder(
    @CurrentUser() userId: string,
    @Param('id') id: string,
  ): Promise<void> {
    await this.rules.remove(userId, id);
  }

  // endregion
}
