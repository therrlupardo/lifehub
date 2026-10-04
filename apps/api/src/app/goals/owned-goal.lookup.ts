import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@lifehub/database';

/** The slice of a goal the per-goal history endpoints need. */
export interface OwnedGoal {
  id: string;
  userId: string;
  year: number;
  sourceKey: string;
  params: Record<string, unknown>;
}

/**
 * Owner-scoped goal lookup for the goal history endpoints (#48, #49). A goal
 * belonging to someone else is indistinguishable from a missing one (404).
 */
@Injectable()
export class OwnedGoalLookup {
  constructor(private readonly prisma: PrismaService) {}

  async find(userId: string, goalId: string): Promise<OwnedGoal> {
    const goal = await this.prisma.goal.findFirst({
      where: { id: goalId, userId },
      select: {
        id: true,
        userId: true,
        year: true,
        sourceKey: true,
        params: true,
      },
    });
    if (!goal) {
      throw new NotFoundException(`Goal ${goalId} not found`);
    }
    return {
      ...goal,
      params: (goal.params ?? {}) as Record<string, unknown>,
    };
  }
}
