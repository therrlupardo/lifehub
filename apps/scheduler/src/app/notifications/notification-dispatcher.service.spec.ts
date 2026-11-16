import { Logger } from '@nestjs/common';
import { PrismaService } from '@lifehub/database';
import type {
  NotificationContent,
  NotificationContentProvider,
} from './content/notification-content-provider';
import type { NotificationContentRegistry } from './content/notification-content-registry';
import { NotificationDispatcher } from './notification-dispatcher.service';
import type { PushDeliveryOutcome, PushSender } from './push-sender.service';

// Monday 9 Nov 2026, 07:15 UTC = 08:15 in Warsaw.
const MONDAY_QUARTER_PAST_EIGHT = new Date('2026-11-09T07:15:00Z');
const MONDAY = 0;
const SUNDAY = 6;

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
  kind: 'routine',
  routineId: 'r1',
  title: null,
  body: null,
  target: null,
  rhythm: { type: 'weekdays', weekdays: [MONDAY] },
  time: '08:15',
  enabled: true,
  createdAt: new Date(),
  user: { pushSubscriptions: [subscription('s1'), subscription('s2')] },
  ...overrides,
});

const ROUTINE_CONTENT: NotificationContent = {
  title: 'Rozciąganie',
  body: '1 ćwiczenie, 1 seria, ~1 minuta',
  url: '/training/routines/r1',
};

const build = (
  rules: unknown[],
  options: {
    outcomes?: Record<string, PushDeliveryOutcome>;
    configured?: boolean;
    content?: NotificationContent | null;
  } = {},
) => {
  const findMany = jest.fn().mockResolvedValue(rules);
  const deleteMany = jest.fn().mockResolvedValue({ count: 1 });
  const prisma = {
    notificationRule: { findMany },
    pushSubscription: { deleteMany },
  } as unknown as PrismaService;
  const send = jest.fn(
    async (target: { endpoint: string }): Promise<PushDeliveryOutcome> =>
      options.outcomes?.[target.endpoint.split('/').pop() as string] ?? 'sent',
  );
  const sender = {
    isConfigured: () => options.configured ?? true,
    send,
  } as unknown as PushSender;
  const content = jest
    .fn()
    .mockResolvedValue(
      options.content === undefined ? ROUTINE_CONTENT : options.content,
    );
  const routineProvider: NotificationContentProvider = {
    kind: 'routine',
    timeToLiveSeconds: () => 21_600,
    tag: (target) => `routine:${target.routineId}`,
    content,
  };
  const registry = {
    providerFor: (kind: string) =>
      kind === routineProvider.kind ? routineProvider : undefined,
  } as unknown as NotificationContentRegistry;
  return {
    dispatcher: new NotificationDispatcher(prisma, sender, registry),
    findMany,
    deleteMany,
    send,
    content,
  };
};

describe('NotificationDispatcher', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it("queries enabled rules of the slot's times and pushes the provider's content to every device", async () => {
    const { dispatcher, findMany, send, content } = build([rule()]);

    await dispatcher.dispatch(MONDAY_QUARTER_PAST_EIGHT);

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { enabled: true, time: { in: ['08:15'] } },
      }),
    );
    expect(content).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'rule-1' }),
      '2026-11-09',
    );
    expect(send).toHaveBeenCalledTimes(2);
    const [target, payload, timeToLive] = send.mock.calls[0] as unknown as [
      { endpoint: string },
      string,
      number,
    ];
    expect(target.endpoint).toBe('https://push.example/s1');
    expect(JSON.parse(payload).notification).toEqual(
      expect.objectContaining({ title: 'Rozciąganie', tag: 'routine:r1' }),
    );
    expect(timeToLive).toBe(21_600);
  });

  it('skips rules whose Rytm excludes the Polish day', async () => {
    const { dispatcher, send } = build([
      rule({ rhythm: { type: 'weekdays', weekdays: [SUNDAY] } }),
      rule({ id: 'rule-2', rhythm: { type: 'monthDays', days: ['last'] } }),
    ]);

    await dispatcher.dispatch(MONDAY_QUARTER_PAST_EIGHT);

    expect(send).not.toHaveBeenCalled();
  });

  it('fires a month-days rule on its day', async () => {
    const { dispatcher, send } = build([
      rule({ rhythm: { type: 'monthDays', days: [9] } }),
    ]);

    await dispatcher.dispatch(MONDAY_QUARTER_PAST_EIGHT);

    expect(send).toHaveBeenCalledTimes(2);
  });

  it('sends nothing when the provider suppresses the push', async () => {
    const { dispatcher, send } = build([rule()], { content: null });

    await dispatcher.dispatch(MONDAY_QUARTER_PAST_EIGHT);

    expect(send).not.toHaveBeenCalled();
  });

  it('skips, with a warning, a kind without a provider or a malformed Rytm', async () => {
    const { dispatcher, send } = build([
      rule({ kind: 'weigh-in' }),
      rule({ id: 'rule-2', rhythm: { type: 'everyNWeeks' } }),
    ]);

    await dispatcher.dispatch(MONDAY_QUARTER_PAST_EIGHT);

    expect(send).not.toHaveBeenCalled();
    expect(Logger.prototype.warn).toHaveBeenCalledTimes(2);
  });

  it('removes subscriptions the push service reports as gone, once', async () => {
    const { dispatcher, deleteMany, send } = build(
      [rule(), rule({ id: 'rule-2' })],
      { outcomes: { s1: 'gone' } },
    );

    await dispatcher.dispatch(MONDAY_QUARTER_PAST_EIGHT);

    expect(deleteMany).toHaveBeenCalledTimes(1);
    expect(deleteMany).toHaveBeenCalledWith({ where: { id: 's1' } });
    // s1 once (gone), s2 for both rules.
    expect(send).toHaveBeenCalledTimes(3);
  });

  it('keeps failed subscriptions and does not retry', async () => {
    const { dispatcher, deleteMany, send } = build([rule()], {
      outcomes: { s1: 'failed' },
    });

    await dispatcher.dispatch(MONDAY_QUARTER_PAST_EIGHT);

    expect(deleteMany).not.toHaveBeenCalled();
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('fires the skipped quarters with 03:00 on spring-forward day', async () => {
    const { dispatcher, findMany } = build([]);

    // 29 Mar 2026, 01:00 UTC — 03:00 CEST, right after 01:45 CET.
    await dispatcher.dispatch(new Date('2026-03-29T01:00:00Z'));

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          enabled: true,
          time: { in: ['02:00', '02:15', '02:30', '02:45', '03:00'] },
        },
      }),
    );
  });

  it('sends nothing on the repeated DST hour', async () => {
    const { dispatcher, findMany } = build([rule()]);

    // 25 Oct 2026, 01:30 UTC — the second 02:30 in Warsaw.
    await dispatcher.dispatch(new Date('2026-10-25T01:30:00Z'));

    expect(findMany).not.toHaveBeenCalled();
  });

  it('does nothing and warns when push is not configured', async () => {
    const { dispatcher, findMany } = build([rule()], { configured: false });

    await dispatcher.dispatch(MONDAY_QUARTER_PAST_EIGHT);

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

    await expect(dispatcher.onQuarterHourTick()).resolves.toBeUndefined();
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining('db down'),
      expect.anything(),
    );
  });
});
