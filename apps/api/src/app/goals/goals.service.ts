import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Goal, Prisma, PrismaService } from '@lifehub/database';
import { computeGoalState, type GoalState } from '@lifehub/domain';
import { ContributionSourceRegistry } from './contribution-source.registry';
import type {
  ContributionContext,
  ContributionSource,
} from './contribution-source';
import type { CreateGoalDto } from './goals.dto';

/** Computes goal state live. Always scoped by `userId`. */
@Injectable()
export class GoalsService {
  private readonly logger = new Logger(GoalsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly registry: ContributionSourceRegistry,
  ) {}

  /** Server clock — the default "now" for pace. */
  now(): Date {
    return new Date();
  }

  async getState(
    userId: string,
    goalId: string,
    asOf: Date,
  ): Promise<GoalState> {
    this.logger.log(`Computing state for goal ${goalId}`);
    const goal = await this.prisma.goal.findFirst({
      where: { id: goalId, userId },
    });
    if (!goal) {
      throw new NotFoundException(`Goal ${goalId} not found`);
    }
    return this.computeFor(goal, asOf);
  }

  async list(
    userId: string,
    asOf: Date,
  ): Promise<Array<{ id: string; name: string; state: GoalState }>> {
    this.logger.log(`Listing goals for user ${userId}`);
    const goals = await this.prisma.goal.findMany({ where: { userId } });
    const result = await Promise.all(
      goals.map(async (goal) => ({
        id: goal.id,
        name: goal.name,
        state: await this.computeFor(goal, asOf),
      })),
    );
    this.logger.log(`Computed ${result.length} goals for user ${userId}`);
    return result;
  }

  /** Creates a goal for the owner. `params` defaults to `{}`. */
  async createGoal(userId: string, dto: CreateGoalDto): Promise<Goal> {
    const goal = await this.prisma.goal.create({
      data: {
        userId,
        name: dto.name,
        year: dto.year,
        sourceKey: dto.sourceKey,
        params: (dto.params ?? {}) as Prisma.InputJsonValue,
        shape: dto.shape,
        comparator: dto.comparator,
        targetKind: dto.targetKind,
        targetValue:
          dto.targetKind === 'FIXED' ? (dto.targetValue ?? null) : null,
        targetFactor:
          dto.targetKind === 'CALENDAR' ? (dto.targetFactor ?? null) : null,
      },
    });
    this.logger.log(`Created goal ${goal.id} (source=${dto.sourceKey})`);
    return goal;
  }

  /** Returns the `sourceKey` of a goal owned by the user (or throws NotFound). */
  async findSourceKey(userId: string, goalId: string): Promise<string> {
    const goal = await this.prisma.goal.findFirst({
      where: { id: goalId, userId },
      select: { sourceKey: true },
    });
    if (!goal) {
      throw new NotFoundException(`Goal ${goalId} not found`);
    }
    return goal.sourceKey;
  }

  private async computeFor(goal: Goal, asOf: Date): Promise<GoalState> {
    const source = this.registry.get(goal.sourceKey);
    const ctx: ContributionContext = {
      userId: goal.userId,
      goalId: goal.id,
      year: goal.year,
      params: (goal.params ?? {}) as Record<string, unknown>,
    };
    const target = await this.resolveTarget(goal, source, ctx);
    const contributions = await source.emit(ctx);
    return computeGoalState({
      shape: goal.shape,
      comparator: goal.comparator,
      target,
      contributions,
      year: goal.year,
      asOf,
    });
  }

  private async resolveTarget(
    goal: Goal,
    source: ContributionSource,
    ctx: ContributionContext,
  ): Promise<number> {
    if (goal.targetKind === 'FIXED') {
      if (goal.targetValue === null) {
        throw new BadRequestException('FIXED goal without targetValue');
      }
      return goal.targetValue;
    }
    // CALENDAR
    if (goal.targetFactor === null) {
      throw new BadRequestException('CALENDAR goal without targetFactor');
    }
    if (!source.qualifyingDays) {
      throw new BadRequestException(
        `Source ${source.key} does not provide qualifying days for a CALENDAR goal`,
      );
    }
    return goal.targetFactor * (await source.qualifyingDays(ctx));
  }
}
