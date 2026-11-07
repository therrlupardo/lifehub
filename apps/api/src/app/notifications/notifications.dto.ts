import { BadRequestException } from '@nestjs/common';
import {
  isValidReminderHour,
  isValidWeekdayMask,
  type PushSubscriptionRequest,
  type PushUnsubscribeRequest,
  type ReminderRuleRequest,
  type UpdateReminderRuleRequest,
} from '@lifehub/domain';

/** Request body for creating a reminder rule (wire contract: `ReminderRuleRequest`). */
export type CreateReminderRuleDto = ReminderRuleRequest;

/** Request body for editing a reminder rule (wire contract: `UpdateReminderRuleRequest`). */
export type UpdateReminderRuleDto = UpdateReminderRuleRequest;

/** Request body for registering this device (wire contract: `PushSubscriptionRequest`). */
export type PushSubscriptionDto = PushSubscriptionRequest;

/** Request body for unregistering this device (wire contract: `PushUnsubscribeRequest`). */
export type PushUnsubscribeDto = PushUnsubscribeRequest;

// region reminder rules

/** Fields a reminder PATCH may carry. Anything else is rejected. */
const UPDATABLE_FIELDS: ReadonlySet<string> = new Set<
  keyof UpdateReminderRuleRequest
>(['routineId', 'daysOfWeek', 'hour', 'enabled']);

function assertRoutineId(routineId: unknown): void {
  if (typeof routineId !== 'string' || !routineId.trim()) {
    throw new BadRequestException('routineId is required');
  }
}

function assertDaysOfWeek(daysOfWeek: unknown): void {
  if (!isValidWeekdayMask(daysOfWeek)) {
    throw new BadRequestException(
      'daysOfWeek must be a weekday bit mask between 1 and 127',
    );
  }
}

function assertHour(hour: unknown): void {
  if (!isValidReminderHour(hour)) {
    throw new BadRequestException('hour must be a full hour between 0 and 23');
  }
}

function assertEnabled(enabled: unknown): void {
  if (typeof enabled !== 'boolean') {
    throw new BadRequestException('enabled must be a boolean');
  }
}

/** Validates a reminder rule creation request — every field is required. */
export function validateCreateReminderRule(dto: CreateReminderRuleDto): void {
  if (!dto || typeof dto !== 'object') {
    throw new BadRequestException('body must be an object');
  }
  assertRoutineId(dto.routineId);
  assertDaysOfWeek(dto.daysOfWeek);
  assertHour(dto.hour);
  assertEnabled(dto.enabled);
}

/** Validates a reminder rule PATCH — at least one known field, each valid. */
export function validateUpdateReminderRule(dto: UpdateReminderRuleDto): void {
  if (!dto || typeof dto !== 'object') {
    throw new BadRequestException('body must be an object');
  }
  const fields = Object.keys(dto);
  if (fields.length === 0) {
    throw new BadRequestException('at least one field is required');
  }
  const unknown = fields.filter((field) => !UPDATABLE_FIELDS.has(field));
  if (unknown.length) {
    throw new BadRequestException(`Unknown fields: ${unknown.join(', ')}`);
  }
  if (dto.routineId !== undefined) assertRoutineId(dto.routineId);
  if (dto.daysOfWeek !== undefined) assertDaysOfWeek(dto.daysOfWeek);
  if (dto.hour !== undefined) assertHour(dto.hour);
  if (dto.enabled !== undefined) assertEnabled(dto.enabled);
}

// endregion

// region push subscriptions

/** Push services are always HTTPS; anything else is not a real subscription
 * (and must not make the scheduler POST to an arbitrary host). */
function assertEndpoint(endpoint: unknown): void {
  if (typeof endpoint !== 'string' || !URL.canParse(endpoint)) {
    throw new BadRequestException('endpoint must be a URL');
  }
  if (new URL(endpoint).protocol !== 'https:') {
    throw new BadRequestException('endpoint must be an https URL');
  }
}

function assertKey(value: unknown, name: string): void {
  if (typeof value !== 'string' || !value.trim()) {
    throw new BadRequestException(`keys.${name} is required`);
  }
}

/** Validates a `PushSubscription.toJSON()` body. */
export function validatePushSubscription(dto: PushSubscriptionDto): void {
  if (!dto || typeof dto !== 'object') {
    throw new BadRequestException('body must be an object');
  }
  assertEndpoint(dto.endpoint);
  if (!dto.keys || typeof dto.keys !== 'object') {
    throw new BadRequestException('keys are required');
  }
  assertKey(dto.keys.p256dh, 'p256dh');
  assertKey(dto.keys.auth, 'auth');
}

/** Validates an unsubscribe body. */
export function validatePushUnsubscribe(dto: PushUnsubscribeDto): void {
  if (!dto || typeof dto !== 'object') {
    throw new BadRequestException('body must be an object');
  }
  assertEndpoint(dto.endpoint);
}

// endregion
