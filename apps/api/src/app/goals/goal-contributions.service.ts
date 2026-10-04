import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@lifehub/database';
import {
  goalYearOf,
  type Contribution,
  type ContributionView,
} from '@lifehub/domain';
import { ContributionSourceRegistry } from './contribution-source.registry';
import { type OwnedGoal, OwnedGoalLookup } from './owned-goal.lookup';

/**
 * A goal's contribution history (`GET /api/goals/:id/contributions`, #48):
 * what its source emitted within the goal's year (Polish time), newest first.
 */
@Injectable()
export class GoalContributionsService {
  private readonly logger = new Logger(GoalContributionsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly registry: ContributionSourceRegistry,
    private readonly goals: OwnedGoalLookup,
  ) {}

  async list(userId: string, goalId: string): Promise<ContributionView[]> {
    const goal = await this.goals.find(userId, goalId);
    const contributions = await this.registry.get(goal.sourceKey).emit({
      userId: goal.userId,
      goalId: goal.id,
      year: goal.year,
      params: goal.params,
    });
    const inYear = contributions.filter(
      (contribution) => goalYearOf(contribution.eventDate) === goal.year,
    );
    const labelOf = await this.labelResolver(goal);
    const kind = this.kindOf(goal.sourceKey);
    this.logger.log(
      `Listing ${inYear.length}/${contributions.length} contributions of goal ${goalId} in ${goal.year}`,
    );
    return inYear
      .sort(
        (left, right) => right.eventDate.getTime() - left.eventDate.getTime(),
      )
      .map((contribution) => ({
        ref: contribution.ref,
        eventDate: contribution.eventDate.toISOString(),
        value: contribution.value,
        kind,
        label: labelOf(contribution),
        sessionId: contribution.sessionId ?? null,
      }));
  }

  private kindOf(sourceKey: string): ContributionView['kind'] {
    switch (sourceKey) {
      case 'manual':
        return 'manual';
      default:
        return 'auto';
    }
  }

  /**
   * Label per contribution: the grade label for `climbing.maxGrade` (whose
   * value is a grade rank on `params.scaleId`), otherwise always `null`.
   */
  private async labelResolver(
    goal: OwnedGoal,
  ): Promise<(contribution: Contribution) => string | null> {
    switch (goal.sourceKey) {
      case 'climbing.maxGrade':
        return this.gradeLabelResolver(goal);
      default:
        return () => null;
    }
  }

  private async gradeLabelResolver(
    goal: OwnedGoal,
  ): Promise<(contribution: Contribution) => string | null> {
    const scaleId = goal.params['scaleId'];
    if (typeof scaleId !== 'string' || scaleId.length === 0) {
      this.logger.warn(
        `Goal ${goal.id} (climbing.maxGrade) has no scaleId — contributions stay unlabelled`,
      );
      return () => null;
    }
    const grades = await this.prisma.grade.findMany({
      where: { scaleId },
      select: { rank: true, label: true },
    });
    const labelByRank = new Map(
      grades.map((grade) => [grade.rank, grade.label]),
    );
    return (contribution) => {
      const label = labelByRank.get(contribution.value);
      if (label === undefined) {
        this.logger.warn(
          `No grade of rank ${contribution.value} on scale ${scaleId} — contribution ${contribution.ref} stays unlabelled`,
        );
        return null;
      }
      return label;
    };
  }
}
