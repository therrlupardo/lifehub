import { Logger } from '@nestjs/common';
import type { NotificationRule, PrismaService } from '@lifehub/database';
import { RoutineContentProvider } from './routine-content.provider';

const rule = (overrides: Partial<NotificationRule> = {}): NotificationRule => ({
  id: 'rule-1',
  userId: 'u1',
  kind: 'routine',
  routineId: 'r1',
  title: null,
  body: null,
  target: null,
  rhythm: { type: 'daily' },
  time: '08:00',
  enabled: true,
  createdAt: new Date(),
  ...overrides,
});

const build = (routine: unknown) => {
  const findFirst = jest.fn().mockResolvedValue(routine);
  const prisma = { routine: { findFirst } } as unknown as PrismaService;
  return { provider: new RoutineContentProvider(prisma), findFirst };
};

describe('RoutineContentProvider', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it('shows the routine name and summary and opens its start screen', async () => {
    const { provider, findFirst } = build({
      id: 'r1',
      name: 'Poranne rozciąganie',
      items: [
        { sets: 2, durationS: 45, reps: null, restS: 15 },
        { sets: 1, durationS: null, reps: 10, restS: 30 },
      ],
    });

    await expect(provider.content(rule())).resolves.toEqual({
      title: 'Poranne rozciąganie',
      body: '2 ćwiczenia, 3 serie, ~3 minuty',
      url: '/training/routines/r1',
    });
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'r1', archivedAt: null } }),
    );
  });

  it('tags by routine and lives 6 hours', () => {
    const { provider } = build(null);

    expect(provider.kind).toBe('routine');
    expect(provider.tag(rule())).toBe('routine:r1');
    expect(provider.timeToLiveSeconds()).toBe(6 * 60 * 60);
  });

  it('sends nothing, with a warning, for a missing or archived routine', async () => {
    const { provider } = build(null);

    await expect(provider.content(rule())).resolves.toBeNull();
    await expect(
      provider.content(rule({ routineId: null })),
    ).resolves.toBeNull();
    expect(Logger.prototype.warn).toHaveBeenCalledTimes(2);
  });
});
