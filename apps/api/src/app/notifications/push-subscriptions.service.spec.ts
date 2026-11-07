import { Logger } from '@nestjs/common';
import { PrismaService } from '@lifehub/database';
import { PushSubscriptionsService } from './push-subscriptions.service';

const buildPrisma = () => {
  const pushSubscription = {
    upsert: jest.fn().mockResolvedValue({}),
    deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
  };
  return {
    prisma: { pushSubscription } as unknown as PrismaService,
    pushSubscription,
  };
};

describe('PushSubscriptionsService', () => {
  const originalKey = process.env['VAPID_PUBLIC_KEY'];

  afterEach(() => {
    process.env['VAPID_PUBLIC_KEY'] = originalKey;
    jest.restoreAllMocks();
  });

  it('exposes the configured VAPID public key', () => {
    process.env['VAPID_PUBLIC_KEY'] = 'BPublicKey';
    const service = new PushSubscriptionsService(buildPrisma().prisma);

    expect(service.vapidPublicKey()).toBe('BPublicKey');
  });

  it('warns and exposes null when the key is missing', () => {
    delete process.env['VAPID_PUBLIC_KEY'];
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const service = new PushSubscriptionsService(buildPrisma().prisma);

    expect(service.vapidPublicKey()).toBeNull();
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('VAPID_PUBLIC_KEY is not set'),
    );
  });

  it('upserts by endpoint, moving the device to the caller', async () => {
    const { prisma, pushSubscription } = buildPrisma();
    const service = new PushSubscriptionsService(prisma);

    await service.register('u1', {
      endpoint: 'https://push.example/abc',
      keys: { p256dh: 'p', auth: 'a' },
    });

    expect(pushSubscription.upsert).toHaveBeenCalledWith({
      where: { endpoint: 'https://push.example/abc' },
      update: { userId: 'u1', p256dh: 'p', auth: 'a' },
      create: {
        userId: 'u1',
        endpoint: 'https://push.example/abc',
        p256dh: 'p',
        auth: 'a',
      },
    });
  });

  it("removes only the caller's subscription", async () => {
    const { prisma, pushSubscription } = buildPrisma();
    const service = new PushSubscriptionsService(prisma);

    await service.unregister('u1', 'https://push.example/abc');

    expect(pushSubscription.deleteMany).toHaveBeenCalledWith({
      where: { userId: 'u1', endpoint: 'https://push.example/abc' },
    });
  });
});
