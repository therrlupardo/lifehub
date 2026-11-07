import { BadRequestException } from '@nestjs/common';
import {
  type CreateReminderRuleDto,
  type PushSubscriptionDto,
  type UpdateReminderRuleDto,
  validateCreateReminderRule,
  validatePushSubscription,
  validatePushUnsubscribe,
  validateUpdateReminderRule,
} from './notifications.dto';

const validRule: CreateReminderRuleDto = {
  routineId: 'r1',
  daysOfWeek: 127,
  hour: 8,
  enabled: true,
};

const validSubscription: PushSubscriptionDto = {
  endpoint: 'https://fcm.googleapis.com/fcm/send/abc',
  keys: { p256dh: 'key', auth: 'secret' },
};

describe('validateCreateReminderRule', () => {
  it('accepts a complete rule', () => {
    expect(() => validateCreateReminderRule(validRule)).not.toThrow();
  });

  it.each<[string, Partial<CreateReminderRuleDto>]>([
    ['a missing routine', { routineId: ' ' }],
    ['an empty weekday mask', { daysOfWeek: 0 }],
    ['a mask beyond Sunday', { daysOfWeek: 128 }],
    ['an hour past 23', { hour: 24 }],
    ['a fractional hour', { hour: 8.5 }],
    ['a non-boolean enabled flag', { enabled: 'yes' as unknown as boolean }],
  ])('rejects %s', (_label, override) => {
    expect(() =>
      validateCreateReminderRule({ ...validRule, ...override }),
    ).toThrow(BadRequestException);
  });
});

describe('validateUpdateReminderRule', () => {
  it('accepts a partial update', () => {
    expect(() => validateUpdateReminderRule({ enabled: false })).not.toThrow();
    expect(() => validateUpdateReminderRule({ hour: 0 })).not.toThrow();
  });

  it('rejects an empty body', () => {
    expect(() => validateUpdateReminderRule({})).toThrow(BadRequestException);
  });

  it('rejects unknown fields', () => {
    expect(() =>
      validateUpdateReminderRule({
        userId: 'u2',
      } as unknown as UpdateReminderRuleDto),
    ).toThrow('Unknown fields: userId');
  });

  it('rejects an invalid field value', () => {
    expect(() => validateUpdateReminderRule({ daysOfWeek: -1 })).toThrow(
      BadRequestException,
    );
  });
});

describe('validatePushSubscription', () => {
  it('accepts PushSubscription.toJSON()', () => {
    expect(() => validatePushSubscription(validSubscription)).not.toThrow();
  });

  it('rejects a non-https endpoint', () => {
    expect(() =>
      validatePushSubscription({
        ...validSubscription,
        endpoint: 'http://internal.host/hook',
      }),
    ).toThrow('endpoint must be an https URL');
    expect(() =>
      validatePushSubscription({ ...validSubscription, endpoint: 'nope' }),
    ).toThrow('endpoint must be a URL');
  });

  it('rejects missing keys', () => {
    expect(() =>
      validatePushSubscription({
        endpoint: validSubscription.endpoint,
      } as PushSubscriptionDto),
    ).toThrow('keys are required');
    expect(() =>
      validatePushSubscription({
        ...validSubscription,
        keys: { p256dh: 'key', auth: '' },
      }),
    ).toThrow('keys.auth is required');
  });
});

describe('validatePushUnsubscribe', () => {
  it('requires an https endpoint', () => {
    expect(() =>
      validatePushUnsubscribe({ endpoint: validSubscription.endpoint }),
    ).not.toThrow();
    expect(() => validatePushUnsubscribe({ endpoint: '' })).toThrow(
      BadRequestException,
    );
  });
});
