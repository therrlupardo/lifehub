import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import type {
  NotificationDefaultsModule,
  NotificationKind,
  NotificationRuleView,
  VapidPublicKeyView,
} from '@lifehub/domain';
import { CurrentUser } from '../auth/current-user.decorator';
import { NotificationRulesService } from './notification-rules.service';
import {
  type CreateNotificationRuleDto,
  type PushSubscriptionDto,
  type PushUnsubscribeDto,
  type UpdateNotificationRuleDto,
  validateCreateNotificationRule,
  validateNotificationDefaultsModule,
  validateNotificationKindFilter,
  validatePushSubscription,
  validatePushUnsubscribe,
  validateUpdateNotificationRule,
} from './notifications.dto';
import { PushSubscriptionsService } from './push-subscriptions.service';

/** Web Push Przypomnienia (#20, #118): device registration, rule CRUD and
 * the modules' default rules (#126). */
@Controller('notifications')
export class NotificationsController {
  constructor(
    private readonly subscriptions: PushSubscriptionsService,
    private readonly rules: NotificationRulesService,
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

  // region notification rules

  /** The caller's rules; `?kind=routine` narrows them to one kind. */
  @Get('rules')
  async listRules(
    @CurrentUser() userId: string,
    @Query('kind') kind?: NotificationKind,
  ): Promise<NotificationRuleView[]> {
    validateNotificationKindFilter(kind);
    return this.rules.list(userId, kind);
  }

  @Post('rules')
  async createRule(
    @CurrentUser() userId: string,
    @Body() dto: CreateNotificationRuleDto,
  ): Promise<NotificationRuleView> {
    validateCreateNotificationRule(dto);
    return this.rules.create(userId, dto);
  }

  @Patch('rules/:id')
  async updateRule(
    @CurrentUser() userId: string,
    @Param('id') id: string,
    @Body() dto: UpdateNotificationRuleDto,
  ): Promise<NotificationRuleView> {
    validateUpdateNotificationRule(dto);
    return this.rules.update(userId, id, dto);
  }

  /**
   * Gives the caller the module's default rules the first time (#126) —
   * the Plan dnia screen calls it on every visit; later calls, also after the
   * user deleted the rules, change nothing.
   */
  @Post('defaults/:module')
  @HttpCode(204)
  async applyDefaults(
    @CurrentUser() userId: string,
    @Param('module') module: NotificationDefaultsModule,
  ): Promise<void> {
    validateNotificationDefaultsModule(module);
    await this.rules.applyDefaults(userId, module);
  }

  @Delete('rules/:id')
  @HttpCode(204)
  async removeRule(
    @CurrentUser() userId: string,
    @Param('id') id: string,
  ): Promise<void> {
    await this.rules.remove(userId, id);
  }

  // endregion
}
