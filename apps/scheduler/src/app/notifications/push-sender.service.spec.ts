import { Logger } from '@nestjs/common';
import { sendNotification, setVapidDetails, WebPushError } from 'web-push';
import { PushSender } from './push-sender.service';

jest.mock('web-push', () => {
  class MockWebPushError extends Error {
    constructor(
      message: string,
      readonly statusCode: number,
    ) {
      super(message);
    }
  }
  return {
    sendNotification: jest.fn(),
    setVapidDetails: jest.fn(),
    WebPushError: MockWebPushError,
  };
});

const TARGET = {
  endpoint: 'https://fcm.googleapis.com/fcm/send/abc',
  p256dh: 'p',
  auth: 'a',
};

const VAPID_ENV = {
  VAPID_PUBLIC_KEY: 'BPublic',
  VAPID_PRIVATE_KEY: 'private',
  VAPID_SUBJECT: 'mailto:owner@example.com',
};

const webPushError = (statusCode: number) =>
  new (
    WebPushError as unknown as new (
      message: string,
      statusCode: number,
    ) => Error
  )('push failed', statusCode);

describe('PushSender', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    Object.assign(process.env, VAPID_ENV);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    jest.restoreAllMocks();
    jest.mocked(sendNotification).mockReset();
    jest.mocked(setVapidDetails).mockReset();
  });

  it('configures VAPID from the environment', () => {
    const sender = new PushSender();

    expect(sender.isConfigured()).toBe(true);
    expect(setVapidDetails).toHaveBeenCalledWith(
      'mailto:owner@example.com',
      'BPublic',
      'private',
    );
  });

  it('is disabled, with a warning, when a key is missing', () => {
    delete process.env['VAPID_PRIVATE_KEY'];

    const sender = new PushSender();

    expect(sender.isConfigured()).toBe(false);
    expect(Logger.prototype.warn).toHaveBeenCalledWith(
      expect.stringContaining('DISABLED'),
    );
  });

  it('is disabled, with a warning, when the keys are invalid', () => {
    jest.mocked(setVapidDetails).mockImplementation(() => {
      throw new Error('Vapid public key should be 65 bytes long');
    });

    expect(new PushSender().isConfigured()).toBe(false);
    expect(Logger.prototype.warn).toHaveBeenCalledWith(
      expect.stringContaining('65 bytes'),
    );
  });

  it('sends the payload with a TTL and high urgency', async () => {
    jest.mocked(sendNotification).mockResolvedValue({} as never);

    const outcome = await new PushSender().send(
      TARGET,
      '{"notification":{}}',
      21_600,
    );

    expect(outcome).toBe('sent');
    expect(sendNotification).toHaveBeenCalledWith(
      { endpoint: TARGET.endpoint, keys: { p256dh: 'p', auth: 'a' } },
      '{"notification":{}}',
      { TTL: 21_600, urgency: 'high' },
    );
  });

  it.each([404, 410])(
    'reports HTTP %i as a gone subscription',
    async (code) => {
      jest.mocked(sendNotification).mockRejectedValue(webPushError(code));

      await expect(new PushSender().send(TARGET, '{}', 60)).resolves.toBe(
        'gone',
      );
    },
  );

  it('logs any other failure and reports it', async () => {
    jest.mocked(sendNotification).mockRejectedValue(webPushError(500));

    await expect(new PushSender().send(TARGET, '{}', 60)).resolves.toBe(
      'failed',
    );
    expect(Logger.prototype.error).toHaveBeenCalledWith(
      expect.stringContaining('fcm.googleapis.com failed (HTTP 500)'),
    );
  });
});
