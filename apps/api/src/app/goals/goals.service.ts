import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Goal, Prisma, PrismaService } from '@lifehub/database';
import { computeGoalState, type GoalState } from '@lifehub/domain';
import { ContributionSourceRegistry } from './contribution-source.registry';
import type {
  ContributionContext,
  ContributionSource,
} from './contribution-source';
import type { CreateGoalDto } from './goals.dto';

/** Liczy stan celów na żywo. Zawsze scoped `userId`. */
@Injectable()
export class GoalsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly registry: ContributionSourceRegistry,
  ) {}

  /** 'YYYY-MM-DD' z zegara serwera — domyślne "dziś" dla tempa. */
  today(): string {
    return new Date().toISOString().slice(0, 10);
  }

  async getState(
    userId: string,
    goalId: string,
    asOf: string,
  ): Promise<GoalState> {
    const goal = await this.prisma.goal.findFirst({
      where: { id: goalId, userId },
    });
    if (!goal) {
      throw new NotFoundException(`Cel ${goalId} nie istnieje`);
    }
    return this.computeFor(goal, asOf);
  }

  async list(
    userId: string,
    asOf: string,
  ): Promise<Array<{ id: string; name: string; state: GoalState }>> {
    const goals = await this.prisma.goal.findMany({ where: { userId } });
    return Promise.all(
      goals.map(async (goal) => ({
        id: goal.id,
        name: goal.name,
        state: await this.computeFor(goal, asOf),
      })),
    );
  }

  /** Tworzy cel dla właściciela. `params` domyślnie `{}`. */
  createGoal(userId: string, dto: CreateGoalDto): Promise<Goal> {
    return this.prisma.goal.create({
      data: {
        userId,
        name: dto.name,
        year: dto.year,
        sourceKey: dto.sourceKey,
        params: (dto.params ?? {}) as Prisma.InputJsonValue,
        shape: dto.shape,
        comparator: dto.comparator,
        targetKind: dto.targetKind,
        targetValue: dto.targetKind === 'FIXED' ? dto.targetValue ?? null : null,
        targetFactor: dto.targetKind === 'CALENDAR' ? dto.targetFactor ?? null : null,
      },
    });
  }

  /** Zwraca `sourceKey` celu należącego do użytkownika (albo rzuca NotFound). */
  async findSourceKey(userId: string, goalId: string): Promise<string> {
    const goal = await this.prisma.goal.findFirst({
      where: { id: goalId, userId },
      select: { sourceKey: true },
    });
    if (!goal) {
      throw new NotFoundException(`Cel ${goalId} nie istnieje`);
    }
    return goal.sourceKey;
  }

  private async computeFor(goal: Goal, asOf: string): Promise<GoalState> {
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
        throw new BadRequestException('Cel FIXED bez targetValue');
      }
      return goal.targetValue;
    }
    // CALENDAR
    if (goal.targetFactor === null) {
      throw new BadRequestException('Cel CALENDAR bez targetFactor');
    }
    if (!source.qualifyingDays) {
      throw new BadRequestException(
        `Źródło ${source.key} nie dostarcza dni kwalifikowanych dla celu CALENDAR`,
      );
    }
    return goal.targetFactor * (await source.qualifyingDays(ctx));
  }
}
