import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '@lifehub/database';
import { GoalsService } from './goals.service';
import { ContributionSourceRegistry } from './contribution-source.registry';
import type { ContributionSource } from './contribution-source';

const source = (over: Partial<ContributionSource> = {}): ContributionSource => ({
  key: 'manual',
  emit: jest.fn().mockResolvedValue([
    { eventDate: '2026-03-01', value: 30, ref: 'm1' },
  ]),
  ...over,
});

const goalRow = (over: Record<string, unknown> = {}) => ({
  id: 'g1',
  userId: 'u1',
  name: 'Cel',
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

describe('GoalsService.getState', () => {
  it('liczy stan celu FIXED/CUMULATIVE przez silnik', async () => {
    const { service } = buildService(goalRow(), source());
    const state = await service.getState('u1', 'g1', '2026-06-01');
    expect(state.target).toBe(100);
    expect(state.current).toBe(30);
    expect(state.achieved).toBe(false);
  });

  it('rzuca NotFound, gdy cel nie należy do użytkownika', async () => {
    const { service, prisma } = buildService(null, source());
    await expect(service.getState('u1', 'gX', '2026-06-01')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.goal.findFirst).toHaveBeenCalledWith({
      where: { id: 'gX', userId: 'u1' },
    });
  });

  it('rozwiązuje target CALENDAR jako factor × qualifyingDays', async () => {
    const src = source({
      qualifyingDays: jest.fn().mockResolvedValue(365),
    });
    const { service } = buildService(
      goalRow({ targetKind: 'CALENDAR', targetValue: null, targetFactor: 0.95 }),
      src,
    );
    const state = await service.getState('u1', 'g1', '2026-06-01');
    expect(state.target).toBe(346.75); // 0.95 × 365
  });

  it('rzuca, gdy CALENDAR a źródło nie umie qualifyingDays', async () => {
    const { service } = buildService(
      goalRow({ targetKind: 'CALENDAR', targetValue: null, targetFactor: 0.95 }),
      source(), // brak qualifyingDays
    );
    await expect(service.getState('u1', 'g1', '2026-06-01')).rejects.toThrow(
      'nie dostarcza dni kwalifikowanych',
    );
  });
});
