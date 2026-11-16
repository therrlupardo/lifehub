import { BadRequestException } from '@nestjs/common';
import {
  type CreateNotificationRuleDto,
  type PushSubscriptionDto,
  type UpdateNotificationRuleDto,
  validateCreateNotificationRule,
  validateNotificationKindFilter,
  validatePushSubscription,
  validatePushUnsubscribe,
  validateUpdateNotificationRule,
} from './notifications.dto';

const validRule: CreateNotificationRuleDto = {
  kind: 'routine',
  routineId: 'r1',
  rhythm: { type: 'weekdays', weekdays: [0, 6] },
  time: '08:15',
  enabled: true,
};

const validSubscription: PushSubscriptionDto = {
  endpoint: 'https://fcm.googleapis.com/fcm/send/abc',
  keys: { p256dh: 'key', auth: 'secret' },
};

describe('validateCreateNotificationRule', () => {
  it.each<[string, Partial<CreateNotificationRuleDto>]>([
    ['a weekdays rule', {}],
    ['a daily rule', { rhythm: { type: 'daily' } }],
    [
      'a month-days rule',
      { rhythm: { type: 'monthDays', days: [31, 'last'] } },
    ],
    ['midnight', { time: '00:00' }],
    ['the last quarter', { time: '23:45' }],
  ])('accepts %s', (_label, override) => {
    expect(() =>
      validateCreateNotificationRule({ ...validRule, ...override }),
    ).not.toThrow();
  });

  it.each<[string, Record<string, unknown>]>([
    ['an unknown kind', { kind: 'custom' }],
    ['a missing kind', { kind: undefined }],
    ['a missing routine', { routineId: ' ' }],
    ['minutes off the 15-minute grid', { time: '08:10' }],
    ['an hour past 23', { time: '24:00' }],
    ['a numeric time', { time: 8 }],
    ['an empty weekdays Rytm', { rhythm: { type: 'weekdays', weekdays: [] } }],
    ['a month day past 31', { rhythm: { type: 'monthDays', days: [32] } }],
    ['an "every N weeks" Rytm', { rhythm: { type: 'everyNWeeks', weeks: 2 } }],
    ['a non-boolean enabled flag', { enabled: 'yes' }],
    ['an unknown field', { userId: 'u2' }],
  ])('rejects %s', (_label, override) => {
    expect(() =>
      validateCreateNotificationRule({
        ...validRule,
        ...override,
      } as CreateNotificationRuleDto),
    ).toThrow(BadRequestException);
  });
});

describe('validateUpdateNotificationRule', () => {
  it('accepts a partial update', () => {
    expect(() =>
      validateUpdateNotificationRule({ enabled: false }),
    ).not.toThrow();
    expect(() =>
      validateUpdateNotificationRule({ time: '06:45' }),
    ).not.toThrow();
    expect(() =>
      validateUpdateNotificationRule({ rhythm: { type: 'daily' } }),
    ).not.toThrow();
  });

  it('rejects an empty body', () => {
    expect(() => validateUpdateNotificationRule({})).toThrow(
      BadRequestException,
    );
  });

  it('rejects unknown fields and a kind change', () => {
    expect(() =>
      validateUpdateNotificationRule({
        userId: 'u2',
      } as unknown as UpdateNotificationRuleDto),
    ).toThrow('Unknown fields: userId');
    expect(() =>
      validateUpdateNotificationRule({
        kind: 'routine',
      } as unknown as UpdateNotificationRuleDto),
    ).toThrow('Unknown fields: kind');
  });

  it('rejects an invalid field value', () => {
    expect(() => validateUpdateNotificationRule({ time: '7:00' })).toThrow(
      BadRequestException,
    );
    expect(() =>
      validateUpdateNotificationRule({
        rhythm: { type: 'weekdays', weekdays: [7] },
      }),
    ).toThrow(BadRequestException);
  });
});

describe('validateNotificationKindFilter', () => {
  it('accepts no filter or a known kind, rejects anything else', () => {
    expect(() => validateNotificationKindFilter(undefined)).not.toThrow();
    expect(() => validateNotificationKindFilter('routine')).not.toThrow();
    expect(() => validateNotificationKindFilter('weigh-in')).toThrow(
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
