import { BadRequestException } from '@nestjs/common';
import {
  CUSTOM_REMINDER_BODY_MAX_LENGTH,
  CUSTOM_REMINDER_TITLE_MAX_LENGTH,
  isNotificationDefaultsModule,
  isNotificationKind,
  isNotificationTarget,
  isValidCustomReminderBody,
  isValidCustomReminderTitle,
  isValidNotificationTime,
  NOTIFICATION_DEFAULTS_MODULES,
  NOTIFICATION_TARGETS,
  isValidRhythm,
  type NotificationRuleRequest,
  type PushSubscriptionRequest,
  type PushUnsubscribeRequest,
  type UpdateNotificationRuleRequest,
} from '@lifehub/domain';

/** Request body for creating a notification rule (wire contract: `NotificationRuleRequest`). */
export type CreateNotificationRuleDto = NotificationRuleRequest;

/** Request body for editing a notification rule (wire contract: `UpdateNotificationRuleRequest`). */
export type UpdateNotificationRuleDto = UpdateNotificationRuleRequest;

/** Request body for registering this device (wire contract: `PushSubscriptionRequest`). */
export type PushSubscriptionDto = PushSubscriptionRequest;

/** Request body for unregistering this device (wire contract: `PushUnsubscribeRequest`). */
export type PushUnsubscribeDto = PushUnsubscribeRequest;

// region notification rules

/** Fields every rule carries, whatever its kind. */
const TIMING_FIELDS = ['rhythm', 'time', 'enabled'] as const;

/** Fields a routine rule may carry on creation. */
const ROUTINE_RULE_FIELDS: ReadonlySet<string> = new Set([
  'kind',
  'routineId',
  ...TIMING_FIELDS,
]);

/** Fields a custom rule may carry on creation. */
const CUSTOM_RULE_FIELDS: ReadonlySet<string> = new Set([
  'kind',
  'title',
  'body',
  'target',
  ...TIMING_FIELDS,
]);

/** Fields a Plan dnia rule (#126) may carry on creation — timing only. */
const DAY_PLAN_RULE_FIELDS: ReadonlySet<string> = new Set([
  'kind',
  ...TIMING_FIELDS,
]);

/** Fields a PATCH may carry. `kind` is fixed once the rule exists; whether a
 * kind-specific field fits the stored kind is checked against the row. */
const UPDATABLE_FIELDS: ReadonlySet<string> = new Set<
  keyof UpdateNotificationRuleRequest
>(['routineId', 'title', 'body', 'target', ...TIMING_FIELDS]);

function assertObject(dto: unknown): void {
  if (!dto || typeof dto !== 'object' || Array.isArray(dto)) {
    throw new BadRequestException('body must be an object');
  }
}

function assertOnlyFields(dto: object, allowed: ReadonlySet<string>): void {
  const unknown = Object.keys(dto).filter((field) => !allowed.has(field));
  if (unknown.length) {
    throw new BadRequestException(`Unknown fields: ${unknown.join(', ')}`);
  }
}

function assertRoutineId(routineId: unknown): void {
  if (typeof routineId !== 'string' || !routineId.trim()) {
    throw new BadRequestException('routineId is required');
  }
}

function assertTitle(title: unknown): void {
  if (!isValidCustomReminderTitle(title)) {
    throw new BadRequestException(
      `title is required, at most ${CUSTOM_REMINDER_TITLE_MAX_LENGTH} characters`,
    );
  }
}

function assertBody(body: unknown): void {
  if (!isValidCustomReminderBody(body)) {
    throw new BadRequestException(
      `body must be a string of at most ${CUSTOM_REMINDER_BODY_MAX_LENGTH} characters`,
    );
  }
}

function assertTarget(target: unknown): void {
  if (!isNotificationTarget(target)) {
    throw new BadRequestException(
      `target must be one of: ${NOTIFICATION_TARGETS.join(', ')}`,
    );
  }
}

function assertRhythm(rhythm: unknown): void {
  if (!isValidRhythm(rhythm)) {
    throw new BadRequestException(
      "rhythm must be { type: 'daily' }, { type: 'weekdays', weekdays: [0–6, …] } " +
        "or { type: 'monthDays', days: [1–31 | 'last', …] }",
    );
  }
}

function assertTime(time: unknown): void {
  if (!isValidNotificationTime(time)) {
    throw new BadRequestException(
      'time must be HH:MM with minutes 00, 15, 30 or 45',
    );
  }
}

function assertEnabled(enabled: unknown): void {
  if (typeof enabled !== 'boolean') {
    throw new BadRequestException('enabled must be a boolean');
  }
}

/** Validates `?kind=` of the rule list — absent, or a known kind. */
export function validateNotificationKindFilter(kind: unknown): void {
  if (kind !== undefined && !isNotificationKind(kind)) {
    throw new BadRequestException(`Unknown notification kind: ${kind}`);
  }
}

/** Validates `:module` of the default rules — a module that has some. */
export function validateNotificationDefaultsModule(module: unknown): void {
  if (!isNotificationDefaultsModule(module)) {
    throw new BadRequestException(
      `module must be one of: ${NOTIFICATION_DEFAULTS_MODULES.join(', ')}`,
    );
  }
}

/** Validates a rule creation request — a known kind with all its fields. */
export function validateCreateNotificationRule(
  dto: CreateNotificationRuleDto,
): void {
  assertObject(dto);
  if (!isNotificationKind(dto.kind)) {
    throw new BadRequestException(
      `Unknown notification kind: ${String(dto.kind)}`,
    );
  }
  switch (dto.kind) {
    case 'routine':
      assertOnlyFields(dto, ROUTINE_RULE_FIELDS);
      assertRoutineId(dto.routineId);
      break;
    case 'custom':
      assertOnlyFields(dto, CUSTOM_RULE_FIELDS);
      assertTitle(dto.title);
      assertBody(dto.body);
      assertTarget(dto.target);
      break;
    case 'morning-review':
    case 'evening-planning':
      assertOnlyFields(dto, DAY_PLAN_RULE_FIELDS);
      break;
  }
  assertRhythm(dto.rhythm);
  assertTime(dto.time);
  assertEnabled(dto.enabled);
}

/** Validates a rule PATCH — at least one known field, each valid. */
export function validateUpdateNotificationRule(
  dto: UpdateNotificationRuleDto,
): void {
  assertObject(dto);
  if (Object.keys(dto).length === 0) {
    throw new BadRequestException('at least one field is required');
  }
  assertOnlyFields(dto, UPDATABLE_FIELDS);
  if (dto.routineId !== undefined) assertRoutineId(dto.routineId);
  if (dto.title !== undefined) assertTitle(dto.title);
  if (dto.body !== undefined) assertBody(dto.body);
  if (dto.target !== undefined) assertTarget(dto.target);
  if (dto.rhythm !== undefined) assertRhythm(dto.rhythm);
  if (dto.time !== undefined) assertTime(dto.time);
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
  assertObject(dto);
  assertEndpoint(dto.endpoint);
  if (!dto.keys || typeof dto.keys !== 'object') {
    throw new BadRequestException('keys are required');
  }
  assertKey(dto.keys.p256dh, 'p256dh');
  assertKey(dto.keys.auth, 'auth');
}

/** Validates an unsubscribe body. */
export function validatePushUnsubscribe(dto: PushUnsubscribeDto): void {
  assertObject(dto);
  assertEndpoint(dto.endpoint);
}

// endregion
