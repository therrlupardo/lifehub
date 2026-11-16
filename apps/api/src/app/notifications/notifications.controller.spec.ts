import { BadRequestException } from '@nestjs/common';
import { NotificationsController } from './notifications.controller';
import type { PushSubscriptionsService } from './push-subscriptions.service';
import type { NotificationRulesService } from './notification-rules.service';

const buildController = (publicKey: string | null = 'BPublicKey') => {
  const subscriptions = {
    vapidPublicKey: jest.fn().mockReturnValue(publicKey),
    register: jest.fn().mockResolvedValue(undefined),
    unregister: jest.fn().mockResolvedValue(undefined),
  };
  const rules = {
    list: jest.fn().mockResolvedValue([]),
    create: jest.fn().mockResolvedValue({ id: 'rule-1' }),
    update: jest.fn().mockResolvedValue({ id: 'rule-1' }),
    remove: jest.fn().mockResolvedValue(undefined),
    applyDefaults: jest.fn().mockResolvedValue(true),
  };
  const controller = new NotificationsController(
    subscriptions as unknown as PushSubscriptionsService,
    rules as unknown as NotificationRulesService,
  );
  return { controller, subscriptions, rules };
};

describe('NotificationsController', () => {
  it('returns the VAPID public key, or null when unconfigured', () => {
    expect(buildController().controller.vapidPublicKey()).toEqual({
      publicKey: 'BPublicKey',
    });
    expect(buildController(null).controller.vapidPublicKey()).toEqual({
      publicKey: null,
    });
  });

  it('registers a valid subscription for the caller', async () => {
    const { controller, subscriptions } = buildController();
    const body = {
      endpoint: 'https://push.example/abc',
      keys: { p256dh: 'p', auth: 'a' },
    };

    await controller.subscribe('u1', body);

    expect(subscriptions.register).toHaveBeenCalledWith('u1', body);
  });

  it('rejects an invalid subscription before touching the service', async () => {
    const { controller, subscriptions } = buildController();

    await expect(
      controller.subscribe('u1', {
        endpoint: 'http://x',
        keys: { p256dh: 'p', auth: 'a' },
      }),
    ).rejects.toThrow(BadRequestException);
    expect(subscriptions.register).not.toHaveBeenCalled();
  });

  it('lists the rules, optionally of one known kind', async () => {
    const { controller, rules } = buildController();

    await controller.listRules('u1');
    await controller.listRules('u1', 'routine');
    expect(rules.list).toHaveBeenNthCalledWith(1, 'u1', undefined);
    expect(rules.list).toHaveBeenNthCalledWith(2, 'u1', 'routine');

    await expect(
      controller.listRules('u1', 'weigh-in' as unknown as 'routine'),
    ).rejects.toThrow(BadRequestException);
  });

  it('validates rule bodies before touching the service', async () => {
    const { controller, rules } = buildController();
    const valid = {
      kind: 'routine' as const,
      routineId: 'r1',
      rhythm: { type: 'daily' as const },
      time: '08:15',
      enabled: true,
    };

    await expect(
      controller.createRule('u1', { ...valid, time: '08:10' }),
    ).rejects.toThrow(BadRequestException);
    await expect(controller.updateRule('u1', 'rule-1', {})).rejects.toThrow(
      BadRequestException,
    );
    expect(rules.create).not.toHaveBeenCalled();
    expect(rules.update).not.toHaveBeenCalled();

    await controller.createRule('u1', valid);
    expect(rules.create).toHaveBeenCalledWith('u1', valid);

    await controller.updateRule('u1', 'rule-1', { time: '09:30' });
    expect(rules.update).toHaveBeenCalledWith('u1', 'rule-1', {
      time: '09:30',
    });

    await controller.removeRule('u1', 'rule-1');
    expect(rules.remove).toHaveBeenCalledWith('u1', 'rule-1');
  });

  it('gives the default rules of a known module only', async () => {
    const { controller, rules } = buildController();

    await controller.applyDefaults('u1', 'day-plan');
    expect(rules.applyDefaults).toHaveBeenCalledWith('u1', 'day-plan');

    await expect(
      controller.applyDefaults('u1', 'finance' as unknown as 'day-plan'),
    ).rejects.toThrow(BadRequestException);
    expect(rules.applyDefaults).toHaveBeenCalledTimes(1);
  });
});
