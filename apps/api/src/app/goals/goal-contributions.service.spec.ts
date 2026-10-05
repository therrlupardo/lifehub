import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '@lifehub/database';
import type { Contribution } from '@lifehub/domain';
import { GoalContributionsService } from './goal-contributions.service';
import type { ContributionSourceRegistry } from './contribution-source.registry';
import type { OwnedGoal, OwnedGoalLookup } from './owned-goal.lookup';

const buildService = (goal: OwnedGoal | Error, emitted: Contribution[]) => {
  const emit = jest.fn().mockResolvedValue(emitted);
  const registry = {
    get: jest.fn().mockReturnValue({ emit }),
  } as unknown as ContributionSourceRegistry;
  const gradeFindMany = jest.fn().mockResolvedValue([
    { rank: 6, label: '6a' },
    { rank: 8, label: '7a' },
  ]);
  const prisma = {
    grade: { findMany: gradeFindMany },
  } as unknown as PrismaService;
  const find =
    goal instanceof Error
      ? jest.fn().mockRejectedValue(goal)
      : jest.fn().mockResolvedValue(goal);
  const service = new GoalContributionsService(prisma, registry, {
    find,
  } as unknown as OwnedGoalLookup);
  return { service, emit, registry, gradeFindMany };
};

describe('GoalContributionsService', () => {
  it('keeps only the goal-year contributions (Polish time), newest first, with sessionId', async () => {
    const goal: OwnedGoal = {
      id: 'g1',
      userId: 'u1',
      year: 2026,
      sourceKey: 'climbing.sessions',
      params: { discipline: 'ROPE' },
    };
    const { service, emit, registry, gradeFindMany } = buildService(goal, [
      // 1 January 2026 00:30 in Warsaw — belongs to 2026.
      {
        eventDate: new Date('2025-12-31T23:30:00Z'),
        value: 1,
        ref: 's1',
        sessionId: 's1',
      },
      // Still 2025 in Warsaw — dropped.
      {
        eventDate: new Date('2025-12-31T22:30:00Z'),
        value: 1,
        ref: 's0',
        sessionId: 's0',
      },
      {
        eventDate: new Date('2026-06-02T15:00:00Z'),
        value: 1,
        ref: 's2',
        sessionId: 's2',
      },
      // 1 January 2027 in Warsaw — dropped.
      {
        eventDate: new Date('2026-12-31T23:30:00Z'),
        value: 1,
        ref: 's3',
        sessionId: 's3',
      },
    ]);

    const views = await service.list('u1', 'g1');

    expect(registry.get).toHaveBeenCalledWith('climbing.sessions');
    expect(emit).toHaveBeenCalledWith({
      userId: 'u1',
      goalId: 'g1',
      year: 2026,
      params: { discipline: 'ROPE' },
    });
    expect(gradeFindMany).not.toHaveBeenCalled();
    expect(views).toEqual([
      {
        ref: 's2',
        eventDate: '2026-06-02T15:00:00.000Z',
        value: 1,
        kind: 'auto',
        label: null,
        sessionId: 's2',
      },
      {
        ref: 's1',
        eventDate: '2025-12-31T23:30:00.000Z',
        value: 1,
        kind: 'auto',
        label: null,
        sessionId: 's1',
      },
    ]);
  });

  it('marks manual contributions as manual, without sessionId', async () => {
    const { service } = buildService(
      {
        id: 'g1',
        userId: 'u1',
        year: 2026,
        sourceKey: 'manual',
        params: {},
      },
      [{ eventDate: new Date('2026-03-01T00:00:00Z'), value: -2, ref: 'm1' }],
    );

    await expect(service.list('u1', 'g1')).resolves.toEqual([
      {
        ref: 'm1',
        eventDate: '2026-03-01T00:00:00.000Z',
        value: -2,
        kind: 'manual',
        label: null,
        sessionId: null,
      },
    ]);
  });

  it('labels climbing.maxGrade contributions with the grade label of their rank', async () => {
    const { service, gradeFindMany } = buildService(
      {
        id: 'g1',
        userId: 'u1',
        year: 2026,
        sourceKey: 'climbing.maxGrade',
        params: { scaleId: 'french' },
      },
      [
        {
          eventDate: new Date('2026-04-01T10:00:00Z'),
          value: 6,
          ref: 'e1',
          sessionId: 's1',
        },
        {
          eventDate: new Date('2026-05-01T10:00:00Z'),
          value: 8,
          ref: 'e2',
          sessionId: 's2',
        },
        {
          eventDate: new Date('2026-05-02T10:00:00Z'),
          value: 99,
          ref: 'e3',
          sessionId: 's3',
        },
      ],
    );

    const views = await service.list('u1', 'g1');

    expect(gradeFindMany).toHaveBeenCalledWith({
      where: { scaleId: 'french', scale: { userId: 'u1' } },
      select: { rank: true, label: true },
    });
    expect(
      views.map(({ ref, label, sessionId }) => ({ ref, label, sessionId })),
    ).toEqual([
      { ref: 'e3', label: null, sessionId: 's3' }, // unknown rank
      { ref: 'e2', label: '7a', sessionId: 's2' },
      { ref: 'e1', label: '6a', sessionId: 's1' },
    ]);
  });

  it('leaves climbing.maxGrade unlabelled without a scaleId', async () => {
    const { service, gradeFindMany } = buildService(
      {
        id: 'g1',
        userId: 'u1',
        year: 2026,
        sourceKey: 'climbing.maxGrade',
        params: {},
      },
      [
        {
          eventDate: new Date('2026-04-01T10:00:00Z'),
          value: 6,
          ref: 'e1',
          sessionId: 's1',
        },
      ],
    );

    const views = await service.list('u1', 'g1');

    expect(gradeFindMany).not.toHaveBeenCalled();
    expect(views[0].label).toBeNull();
  });

  it("propagates 404 for someone else's goal without emitting", async () => {
    const { service, emit } = buildService(
      new NotFoundException('Goal g1 not found'),
      [],
    );

    await expect(service.list('u2', 'g1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(emit).not.toHaveBeenCalled();
  });
});
