import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '@lifehub/database';
import { OwnedGoalLookup } from './owned-goal.lookup';

describe('OwnedGoalLookup', () => {
  it('finds the goal scoped by owner, defaulting params to {}', async () => {
    const findFirst = jest.fn().mockResolvedValue({
      id: 'g1',
      userId: 'u1',
      year: 2026,
      sourceKey: 'manual',
      params: null,
    });
    const lookup = new OwnedGoalLookup({
      goal: { findFirst },
    } as unknown as PrismaService);

    await expect(lookup.find('u1', 'g1')).resolves.toEqual({
      id: 'g1',
      userId: 'u1',
      year: 2026,
      sourceKey: 'manual',
      params: {},
    });
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'g1', userId: 'u1' } }),
    );
  });

  it("throws 404 for a missing or someone else's goal", async () => {
    const lookup = new OwnedGoalLookup({
      goal: { findFirst: jest.fn().mockResolvedValue(null) },
    } as unknown as PrismaService);

    await expect(lookup.find('u2', 'g1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
