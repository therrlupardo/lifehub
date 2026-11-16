import { BadRequestException } from '@nestjs/common';
import type { RoutineNotificationRuleRequest } from '@lifehub/domain';
import {
  type CreateNotificationRuleDto,
  type PushSubscriptionDto,
  type UpdateNotificationRuleDto,
  validateCreateNotificationRule,
  validateNotificationDefaultsModule,
  validateNotificationKindFilter,
  validatePushSubscription,
  validatePushUnsubscribe,
  validateUpdateNotificationRule,
} from './notifications.dto';

const validRule: RoutineNotificationRuleRequest = {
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
  it.each<[string, Partial<RoutineNotificationRuleRequest>]>([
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
    ['an unknown kind', { kind: 'weigh-in' }],
    [
      'custom fields on a routine rule',
      { title: 'Podlej kwiaty', target: 'dashboard' },
    ],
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

describe('validateCreateNotificationRule — custom', () => {
  const validCustom: CreateNotificationRuleDto = {
    kind: 'custom',
    title: 'Podlej kwiaty',
    body: '',
    target: 'dashboard',
    rhythm: { type: 'weekdays', weekdays: [5] },
    time: '10:00',
    enabled: true,
  };

  it('accepts a custom rule with or without a Dopisek', () => {
    expect(() => validateCreateNotificationRule(validCustom)).not.toThrow();
    expect(() =>
      validateCreateNotificationRule({
        ...validCustom,
        body: 'Te na parapecie',
        target: 'day-plan',
      }),
    ).not.toThrow();
  });

  it.each<[string, Record<string, unknown>]>([
    ['a blank title', { title: '  ' }],
    ['a missing title', { title: undefined }],
    ['a title over 80 characters', { title: 'a'.repeat(81) }],
    ['a missing body', { body: undefined }],
    ['a body over 200 characters', { body: 'a'.repeat(201) }],
    ['a URL as the target', { target: '/goals' }],
    ['an unknown target', { target: 'finance' }],
    ['a routine on a custom rule', { routineId: 'r1' }],
  ])('rejects %s', (_label, override) => {
    expect(() =>
      validateCreateNotificationRule({
        ...validCustom,
        ...override,
      } as CreateNotificationRuleDto),
    ).toThrow(BadRequestException);
  });
});

describe('validateCreateNotificationRule — Plan dnia kinds', () => {
  const morning = {
    kind: 'morning-review' as const,
    rhythm: { type: 'daily' as const },
    time: '07:00',
    enabled: true,
  };

  it('accepts Poranny przegląd and Wieczorne planowanie with only timing', () => {
    expect(() => validateCreateNotificationRule(morning)).not.toThrow();
    expect(() =>
      validateCreateNotificationRule({
        ...morning,
        kind: 'evening-planning',
        time: '21:00',
      }),
    ).not.toThrow();
  });

  it('rejects a routine or custom field and bad timing', () => {
    for (const extra of [
      { routineId: 'r1' },
      { title: 'Plan' },
      { target: 'day-plan' },
    ]) {
      expect(() =>
        validateCreateNotificationRule({
          ...morning,
          ...extra,
        } as CreateNotificationRuleDto),
      ).toThrow(BadRequestException);
    }
    expect(() =>
      validateCreateNotificationRule({ ...morning, time: '07:10' }),
    ).toThrow(BadRequestException);
  });
});

describe('validateNotificationDefaultsModule', () => {
  it('accepts only a module with default rules', () => {
    expect(() => validateNotificationDefaultsModule('day-plan')).not.toThrow();
    expect(() => validateNotificationDefaultsModule('finance')).toThrow(
      BadRequestException,
    );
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

  it('validates the custom fields it carries', () => {
    expect(() =>
      validateUpdateNotificationRule({ title: 'Odczyt licznika', body: '' }),
    ).not.toThrow();
    expect(() => validateUpdateNotificationRule({ title: '' })).toThrow(
      BadRequestException,
    );
    expect(() =>
      validateUpdateNotificationRule({
        target: 'https://example.com',
      } as unknown as UpdateNotificationRuleDto),
    ).toThrow(BadRequestException);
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
    expect(() => validateNotificationKindFilter('custom')).not.toThrow();
    expect(() =>
      validateNotificationKindFilter('morning-review'),
    ).not.toThrow();
    expect(() =>
      validateNotificationKindFilter('evening-planning'),
    ).not.toThrow();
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
