import { Logger } from '@nestjs/common';
import type { PrismaService } from '@lifehub/database';
import { DayPlanReader } from './day-plan-reader';

// 2026-11-16 is a Monday.
const MONDAY = '2026-11-16';
const TUESDAY = '2026-11-17';

const task = (id: string, overrides: Record<string, unknown> = {}) => ({
  id,
  title: `Zadanie ${id}`,
  status: 'TODO',
  recurringTaskId: null,
  catchUpOutcome: null,
  deletedAt: null,
  refKind: null,
  refId: null,
  ...overrides,
});

const template = (id: string, overrides: Record<string, unknown> = {}) => ({
  id,
  title: `Szablon ${id}`,
  rhythm: { type: 'daily' },
  active: true,
  refKind: null,
  refId: null,
  ...overrides,
});

/** A complete session of `routineId` on Monday morning, Polish time. */
const completeSession = (routineId: string) => ({
  routineId,
  startedAt: new Date('2026-11-16T07:00:00Z'),
  itemsDone: ['i1'],
  plannedItemIds: ['i1'],
});

const build = (data: {
  plan?: unknown;
  templates?: unknown[];
  sessions?: unknown[];
  source?: unknown;
}) => {
  const prisma = {
    dayPlan: {
      findUnique: jest.fn().mockResolvedValue(data.plan ?? null),
      findFirst: jest.fn().mockResolvedValue(data.source ?? null),
    },
    recurringTask: {
      findMany: jest.fn().mockResolvedValue(data.templates ?? []),
    },
    trainingSession: {
      findMany: jest.fn().mockResolvedValue(data.sessions ?? []),
    },
  };
  return {
    reader: new DayPlanReader(prisma as unknown as PrismaService),
    prisma,
  };
};

describe('DayPlanReader', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  describe('titlesToDo', () => {
    it('has nothing without a plan or Zadania cykliczne', async () => {
      const { reader, prisma } = build({});

      await expect(reader.titlesToDo('u1', MONDAY)).resolves.toEqual([]);
      expect(prisma.trainingSession.findMany).not.toHaveBeenCalled();
    });

    it("lists the plan's open Zadania, then the occurrences still to come", async () => {
      const { reader, prisma } = build({
        plan: {
          plannedAt: new Date(),
          tasks: [
            task('open'),
            task('done', { status: 'DONE' }),
            task('skipped', { status: 'SKIPPED' }),
            task('gone', { recurringTaskId: 'removed', deletedAt: new Date() }),
            task('trained', { refKind: 'routine', refId: 'stretching' }),
            task('materialized', { recurringTaskId: 'daily' }),
          ],
        },
        templates: [
          template('daily'),
          template('removed'),
          template('pending'),
          template('weekend', {
            rhythm: { type: 'weekdays', weekdays: [5, 6] },
          }),
          template('pending-trained', {
            refKind: 'routine',
            refId: 'stretching',
          }),
        ],
        sessions: [completeSession('stretching')],
      });

      await expect(reader.titlesToDo('u1', MONDAY)).resolves.toEqual([
        'Zadanie open',
        'Zadanie materialized',
        'Szablon pending',
      ]);
      expect(prisma.trainingSession.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            userId: 'u1',
            routineId: { in: ['stretching'] },
            routine: { archivedAt: null },
          }),
        }),
      );
    });

    it('skips, with a warning, a Zadanie cykliczne with a malformed Rytm', async () => {
      const { reader } = build({
        templates: [template('broken', { rhythm: { type: 'yearly' } })],
      });

      await expect(reader.titlesToDo('u1', MONDAY)).resolves.toEqual([]);
      expect(Logger.prototype.warn).toHaveBeenCalled();
    });
  });

  it('tells whether a day is Ułożony', async () => {
    await expect(
      build({ plan: { plannedAt: new Date() } }).reader.isPlanned(
        'u1',
        TUESDAY,
      ),
    ).resolves.toBe(true);
    await expect(
      build({ plan: { plannedAt: null } }).reader.isPlanned('u1', TUESDAY),
    ).resolves.toBe(false);
    await expect(build({}).reader.isPlanned('u1', TUESDAY)).resolves.toBe(
      false,
    );
  });

  describe('catchUpCount', () => {
    it('counts the one-offs left over in the last Ułożony plan', async () => {
      const { reader, prisma } = build({
        source: {
          date: new Date(`${MONDAY}T00:00:00.000Z`),
          tasks: [
            task('open'),
            task('done', { status: 'DONE' }),
            task('occurrence', { recurringTaskId: 'daily' }),
            task('decided', { catchUpOutcome: 'DISMISSED' }),
            task('trained', { refKind: 'routine', refId: 'stretching' }),
            task('skipped', { status: 'SKIPPED' }),
          ],
        },
        sessions: [completeSession('stretching')],
      });

      // Planning Tuesday on Monday evening: Monday's still open and skipped.
      await expect(reader.catchUpCount('u1', TUESDAY, MONDAY)).resolves.toBe(2);
      expect(prisma.dayPlan.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            userId: 'u1',
            plannedAt: { not: null },
            date: { lt: new Date(`${TUESDAY}T00:00:00.000Z`) },
          },
        }),
      );
    });

    it('is zero without an Ułożony plan before the day', async () => {
      await expect(
        build({}).reader.catchUpCount('u1', TUESDAY, MONDAY),
      ).resolves.toBe(0);
    });
  });
});
