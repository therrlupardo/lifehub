import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '@lifehub/database';
import { GoalsService } from './goals.service';
import { ContributionSourceRegistry } from './contribution-source.registry';
import type { ContributionSource } from './contribution-source';

const source = (
  over: Partial<ContributionSource> = {},
): ContributionSource => ({
  key: 'manual',
  emit: jest
    .fn()
    .mockResolvedValue([
      { eventDate: new Date('2026-03-01T00:00:00Z'), value: 30, ref: 'm1' },
    ]),
  ...over,
});

const goalRow = (over: Record<string, unknown> = {}) => ({
  id: 'g1',
  userId: 'u1',
  name: 'Goal',
  year: 2026,
  sourceKey: 'manual',
  params: {},
  shape: 'CUMULATIVE',
  comparator: 'GTE',
  targetKind: 'FIXED',
  targetValue: 100,
  targetFactor: null,
  ...over,
});

const buildService = (goal: unknown, src: ContributionSource) => {
  const prisma = {
    goal: {
      findFirst: jest.fn().mockResolvedValue(goal),
      findMany: jest.fn().mockResolvedValue(goal ? [goal] : []),
    },
  } as unknown as PrismaService;
  const registry = new ContributionSourceRegistry([src]);
  return { service: new GoalsService(prisma, registry), prisma };
};

const asOf = new Date('2026-06-01T00:00:00Z');

describe('GoalsService.getState', () => {
  it('computes a FIXED/CUMULATIVE goal state through the engine', async () => {
    const { service } = buildService(goalRow(), source());
    const state = await service.getState('u1', 'g1', asOf);
    expect(state.target).toBe(100);
    expect(state.current).toBe(30);
    expect(state.achieved).toBe(false);
  });

  it('throws NotFound when the goal does not belong to the user', async () => {
    const { service, prisma } = buildService(null, source());
    await expect(service.getState('u1', 'gX', asOf)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.goal.findFirst).toHaveBeenCalledWith({
      where: { id: 'gX', userId: 'u1' },
    });
  });

  it('resolves a CALENDAR target as factor × qualifyingDays', async () => {
    const src = source({
      qualifyingDays: jest.fn().mockResolvedValue(365),
    });
    const { service } = buildService(
      goalRow({
        targetKind: 'CALENDAR',
        targetValue: null,
        targetFactor: 0.95,
      }),
      src,
    );
    const state = await service.getState('u1', 'g1', asOf);
    expect(state.target).toBe(346.75); // 0.95 × 365
  });

  it('throws when a CALENDAR goal has a source without qualifyingDays', async () => {
    const { service } = buildService(
      goalRow({
        targetKind: 'CALENDAR',
        targetValue: null,
        targetFactor: 0.95,
      }),
      source(), // no qualifyingDays
    );
    await expect(service.getState('u1', 'g1', asOf)).rejects.toThrow(
      'does not provide qualifying days',
    );
  });
});
