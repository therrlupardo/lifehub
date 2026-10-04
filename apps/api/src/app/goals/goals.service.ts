import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Goal, Prisma, PrismaService } from '@lifehub/database';
import {
  computeGoalState,
  goalEditability,
  type GoalDisplay,
  type GoalSourceKey,
  type GoalState,
  type GoalView,
} from '@lifehub/domain';
import { ContributionSourceRegistry } from './contribution-source.registry';
import type {
  ContributionContext,
  ContributionSource,
} from './contribution-source';
import {
  assertShapeMatchesSource,
  type CreateGoalDto,
  type UpdateGoalDto,
} from './goals.dto';
import { assertGoalEditable } from './goal-editability';

const MAX_GRADE_SOURCE = 'climbing.maxGrade';

/**
 * Goal definitions and their live state. Always scoped by `userId`.
 * State is computed at `asOf`; editability always uses the real clock (`now()`).
 */
@Injectable()
export class GoalsService {
  private readonly logger = new Logger(GoalsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly registry: ContributionSourceRegistry,
  ) {}

  /** Server clock — the default "now" for pace and the clock for editability. */
  now(): Date {
    return new Date();
  }

  // region read

  /** One goal owned by the user as a `GoalView`, its state computed at `asOf`. */
  async getView(userId: string, goalId: string, asOf: Date): Promise<GoalView> {
    const goal = await this.findOwnedGoal(userId, goalId);
    return this.toView(goal, asOf);
  }

  /** The user's goals for `year` as `GoalView`s, their state computed at `asOf`. */
  async list(userId: string, year: number, asOf: Date): Promise<GoalView[]> {
    const goals = await this.prisma.goal.findMany({
      where: { userId, year },
      orderBy: { createdAt: 'asc' },
    });
    const views = await Promise.all(
      goals.map((goal) => this.toView(goal, asOf)),
    );
    this.logger.log(
      `Computed ${views.length} goals for user ${userId} in ${year}`,
    );
    return views;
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

  // endregion

  // region write

  /**
   * Creates a goal for the owner. `params` defaults to `{}`. Structural rules
   * are checked by `validateCreateGoal`; here the max-grade target is checked
   * against the user's scale.
   */
  async createGoal(userId: string, dto: CreateGoalDto): Promise<Goal> {
    const params = dto.params ?? {};
    if (dto.sourceKey === MAX_GRADE_SOURCE && dto.targetKind === 'FIXED') {
      await this.assertGradeRankExists(userId, params, dto.targetValue);
    }
    const goal = await this.prisma.goal.create({
      data: {
        userId,
        name: dto.name,
        year: dto.year,
        sourceKey: dto.sourceKey,
        params: params as Prisma.InputJsonValue,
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

  /**
   * Edits a goal's definition — only while it is `OPEN` (409 otherwise).
   * `dto` is already structurally valid (`validateUpdateGoal`); here it is
   * checked against the stored goal: shape vs. source, target vs. kind and,
   * for max-grade goals, the target rank vs. the scale.
   */
  async updateGoal(
    userId: string,
    goalId: string,
    dto: UpdateGoalDto,
  ): Promise<GoalView> {
    const goal = await this.findOwnedGoal(userId, goalId);
    const now = this.now();
    assertGoalEditable(goal.year, now, ['OPEN']);

    const shape = dto.shape ?? goal.shape;
    assertShapeMatchesSource(goal.sourceKey, shape);
    if (dto.targetValue !== undefined && goal.targetKind !== 'FIXED') {
      throw new BadRequestException(
        `targetValue can only be set on FIXED goals (this one is ${goal.targetKind})`,
      );
    }
    const params = dto.params ?? this.paramsOf(goal);
    const targetValue = dto.targetValue ?? goal.targetValue;
    if (
      goal.sourceKey === MAX_GRADE_SOURCE &&
      (dto.params !== undefined || dto.targetValue !== undefined)
    ) {
      await this.assertGradeRankExists(userId, params, targetValue);
    }

    const updated = await this.prisma.goal.update({
      where: { id: goal.id },
      data: {
        name: dto.name,
        params:
          dto.params === undefined
            ? undefined
            : (dto.params as Prisma.InputJsonValue),
        shape: dto.shape,
        comparator: dto.comparator,
        targetValue: dto.targetValue,
      },
    });
    this.logger.log(
      `Updated goal ${goal.id} (fields=${Object.keys(dto).join(',')})`,
    );
    return this.toView(updated, now);
  }

  /**
   * Deletes a goal together with its manual entries, in one transaction —
   * allowed while `OPEN` or `GRACE` (409 once `FROZEN`).
   */
  async deleteGoal(userId: string, goalId: string): Promise<void> {
    const goal = await this.findOwnedGoal(userId, goalId);
    assertGoalEditable(goal.year, this.now(), ['OPEN', 'GRACE']);
    await this.prisma.$transaction([
      this.prisma.manualEntry.deleteMany({
        where: { goalId: goal.id, userId },
      }),
      this.prisma.goal.delete({ where: { id: goal.id } }),
    ]);
    this.logger.log(`Deleted goal ${goal.id} for user ${userId}`);
  }

  // endregion

  // region helpers

  private async findOwnedGoal(userId: string, goalId: string): Promise<Goal> {
    const goal = await this.prisma.goal.findFirst({
      where: { id: goalId, userId },
    });
    if (!goal) {
      throw new NotFoundException(`Goal ${goalId} not found`);
    }
    return goal;
  }

  private paramsOf(goal: Goal): Record<string, unknown> {
    return (goal.params ?? {}) as Record<string, unknown>;
  }

  private async toView(goal: Goal, asOf: Date): Promise<GoalView> {
    const state = await this.computeFor(goal, asOf);
    return {
      id: goal.id,
      name: goal.name,
      year: goal.year,
      sourceKey: goal.sourceKey as GoalSourceKey,
      params: this.paramsOf(goal),
      shape: goal.shape,
      comparator: goal.comparator,
      targetKind: goal.targetKind,
      targetValue: goal.targetValue,
      targetFactor: goal.targetFactor,
      editability: goalEditability(goal.year, this.now()),
      state,
      display: await this.displayFor(goal, state),
    };
  }

  /**
   * Grade labels for a max-grade goal's target and best rank; `null` for every
   * other source. A rank missing from the scale falls back to the raw number.
   */
  private async displayFor(
    goal: Goal,
    state: GoalState,
  ): Promise<GoalDisplay | null> {
    if (goal.sourceKey !== MAX_GRADE_SOURCE) return null;
    const scaleId = this.paramsOf(goal)['scaleId'];
    if (typeof scaleId !== 'string' || scaleId.length === 0) {
      this.logger.warn(`Goal ${goal.id} has no scaleId — no grade labels`);
      return null;
    }
    const grades = await this.prisma.grade.findMany({
      where: { scaleId, scale: { userId: goal.userId } },
      select: { rank: true, label: true },
    });
    const labelByRank = new Map(
      grades.map((grade) => [grade.rank, grade.label]),
    );
    const labelOf = (rank: number): string => {
      const label = labelByRank.get(rank);
      if (label === undefined) {
        this.logger.warn(
          `Goal ${goal.id}: rank ${rank} not found on scale ${scaleId} — showing the raw rank`,
        );
        return String(rank);
      }
      return label;
    };
    return {
      target: labelOf(state.target),
      current: state.current === null ? null : labelOf(state.current),
    };
  }

  /**
   * Throws 400 unless `params.scaleId` is a scale of the user carrying a grade
   * whose `rank` equals `targetValue` (max-grade targets are ranks).
   */
  private async assertGradeRankExists(
    userId: string,
    params: Record<string, unknown>,
    targetValue: number | null | undefined,
  ): Promise<void> {
    const scaleId = params['scaleId'];
    if (typeof scaleId !== 'string' || scaleId.length === 0) {
      throw new BadRequestException(
        `${MAX_GRADE_SOURCE} requires params.scaleId`,
      );
    }
    if (typeof targetValue !== 'number' || !Number.isInteger(targetValue)) {
      throw new BadRequestException(
        `${MAX_GRADE_SOURCE} targetValue must be an integer grade rank`,
      );
    }
    const scale = await this.prisma.gradeScale.findFirst({
      where: { id: scaleId, userId },
      select: {
        grades: { where: { rank: targetValue }, select: { id: true } },
      },
    });
    if (!scale) {
      throw new BadRequestException(`Scale ${scaleId} not found`);
    }
    if (scale.grades.length === 0) {
      throw new BadRequestException(
        `Scale ${scaleId} has no grade with rank ${targetValue}`,
      );
    }
  }

  private async computeFor(goal: Goal, asOf: Date): Promise<GoalState> {
    const source = this.registry.get(goal.sourceKey);
    const context: ContributionContext = {
      userId: goal.userId,
      goalId: goal.id,
      year: goal.year,
      params: this.paramsOf(goal),
    };
    const target = await this.resolveTarget(goal, source, context);
    const contributions = await source.emit(context);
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
    context: ContributionContext,
  ): Promise<number> {
    switch (goal.targetKind) {
      case 'FIXED':
        if (goal.targetValue === null) {
          throw new BadRequestException('FIXED goal without targetValue');
        }
        return goal.targetValue;
      case 'CALENDAR':
        if (goal.targetFactor === null) {
          throw new BadRequestException('CALENDAR goal without targetFactor');
        }
        if (!source.qualifyingDays) {
          throw new BadRequestException(
            `Source ${source.key} does not provide qualifying days for a CALENDAR goal`,
          );
        }
        return goal.targetFactor * (await source.qualifyingDays(context));
    }
  }

  // endregion
}
