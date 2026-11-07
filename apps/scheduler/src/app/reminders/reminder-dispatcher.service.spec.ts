import { Logger } from '@nestjs/common';
import { PrismaService } from '@lifehub/database';
import type { PushDeliveryOutcome, PushSender } from './push-sender.service';
import { ReminderDispatcher } from './reminder-dispatcher.service';

// Monday 9 Nov 2026, 07:00 UTC = 08:00 in Warsaw.
const MONDAY_EIGHT = new Date('2026-11-09T07:00:00Z');
const MONDAY_BIT = 0b1;
const SUNDAY_BIT = 0b1000000;

const subscription = (id: string) => ({
  id,
  userId: 'u1',
  endpoint: `https://push.example/${id}`,
  p256dh: 'p',
  auth: 'a',
  createdAt: new Date(),
});

const rule = (overrides: Record<string, unknown> = {}) => ({
  id: 'rule-1',
  userId: 'u1',
  routineId: 'r1',
  daysOfWeek: MONDAY_BIT,
  hour: 8,
  enabled: true,
  createdAt: new Date(),
  routine: {
    id: 'r1',
    name: 'Rozciąganie',
    items: [{ sets: 1, durationS: 60, reps: null, restS: 0 }],
  },
  user: { pushSubscriptions: [subscription('s1'), subscription('s2')] },
  ...overrides,
});

const build = (
  rules: unknown[],
  outcomes: Record<string, PushDeliveryOutcome> = {},
  configured = true,
) => {
  const findMany = jest.fn().mockResolvedValue(rules);
  const deleteMany = jest.fn().mockResolvedValue({ count: 1 });
  const prisma = {
    reminderRule: { findMany },
    pushSubscription: { deleteMany },
  } as unknown as PrismaService;
  const send = jest.fn(
    async (target: { endpoint: string }): Promise<PushDeliveryOutcome> =>
      outcomes[target.endpoint.split('/').pop() as string] ?? 'sent',
  );
  const sender = {
    isConfigured: () => configured,
    send,
  } as unknown as PushSender;
  return {
    dispatcher: new ReminderDispatcher(prisma, sender),
    findMany,
    deleteMany,
    send,
  };
};

describe('ReminderDispatcher', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => jest.restoreAllMocks());

  it("queries enabled rules of the slot's hours and pushes to every device", async () => {
    const { dispatcher, findMany, send } = build([rule()]);

    await dispatcher.dispatch(MONDAY_EIGHT);

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { enabled: true, hour: { in: [8] } } }),
    );
    expect(send).toHaveBeenCalledTimes(2);
    const [target, payload] = send.mock.calls[0] as unknown as [
      { endpoint: string },
      string,
    ];
    expect(target.endpoint).toBe('https://push.example/s1');
    expect(JSON.parse(payload).notification.title).toBe('Rozciąganie');
  });

  it('skips rules whose weekday mask excludes the Polish weekday', async () => {
    const { dispatcher, send } = build([rule({ daysOfWeek: SUNDAY_BIT })]);

    await dispatcher.dispatch(MONDAY_EIGHT);

    expect(send).not.toHaveBeenCalled();
  });

  it('removes subscriptions the push service reports as gone, once', async () => {
    const { dispatcher, deleteMany, send } = build(
      [rule(), rule({ id: 'rule-2' })],
      { s1: 'gone' },
    );

    await dispatcher.dispatch(MONDAY_EIGHT);

    expect(deleteMany).toHaveBeenCalledTimes(1);
    expect(deleteMany).toHaveBeenCalledWith({ where: { id: 's1' } });
    // s1 once (gone), s2 for both rules.
    expect(send).toHaveBeenCalledTimes(3);
  });

  it('keeps failed subscriptions and does not retry', async () => {
    const { dispatcher, deleteMany, send } = build([rule()], { s1: 'failed' });

    await dispatcher.dispatch(MONDAY_EIGHT);

    expect(deleteMany).not.toHaveBeenCalled();
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('sends nothing on the repeated DST hour', async () => {
    const { dispatcher, findMany } = build([rule()]);

    // 25 Oct 2026, 01:00 UTC — the second 02:00 in Warsaw.
    await dispatcher.dispatch(new Date('2026-10-25T01:00:00Z'));

    expect(findMany).not.toHaveBeenCalled();
  });

  it('does nothing and warns when push is not configured', async () => {
    const { dispatcher, findMany } = build([rule()], {}, false);

    await dispatcher.dispatch(MONDAY_EIGHT);

    expect(findMany).not.toHaveBeenCalled();
    expect(Logger.prototype.warn).toHaveBeenCalledWith(
      expect.stringContaining('not configured'),
    );
  });

  it('logs a failing tick instead of crashing the process', async () => {
    const { dispatcher, findMany } = build([]);
    findMany.mockRejectedValue(new Error('db down'));
    const error = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);

    await expect(dispatcher.onHourlyTick()).resolves.toBeUndefined();
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining('db down'),
      expect.anything(),
    );
  });
});
