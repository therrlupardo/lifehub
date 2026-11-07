import { BadRequestException } from '@nestjs/common';
import { NotificationsController } from './notifications.controller';
import type { PushSubscriptionsService } from './push-subscriptions.service';
import type { ReminderRulesService } from './reminder-rules.service';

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
  };
  const controller = new NotificationsController(
    subscriptions as unknown as PushSubscriptionsService,
    rules as unknown as ReminderRulesService,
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

  it('validates reminder rules before creating or updating', async () => {
    const { controller, rules } = buildController();

    await expect(
      controller.createReminder('u1', {
        routineId: 'r1',
        daysOfWeek: 0,
        hour: 8,
        enabled: true,
      }),
    ).rejects.toThrow(BadRequestException);
    await expect(controller.updateReminder('u1', 'rule-1', {})).rejects.toThrow(
      BadRequestException,
    );
    expect(rules.create).not.toHaveBeenCalled();
    expect(rules.update).not.toHaveBeenCalled();

    await controller.createReminder('u1', {
      routineId: 'r1',
      daysOfWeek: 1,
      hour: 8,
      enabled: true,
    });
    expect(rules.create).toHaveBeenCalledWith('u1', {
      routineId: 'r1',
      daysOfWeek: 1,
      hour: 8,
      enabled: true,
    });
  });
});
