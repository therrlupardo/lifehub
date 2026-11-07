import { Injectable, Logger } from '@nestjs/common';
import {
  isTrainingType,
  polishCalendarDay,
  trainingAttendance,
  type Contribution,
  type TrainingType,
} from '@lifehub/domain';
import type {
  ContributionContext,
  ContributionSource,
} from '../../goals/contribution-source';
import { QualifiedDaysReader } from '../qualified-days.reader';

/** Training type measured when a goal carries no `type` param. */
const DEFAULT_TRAINING_TYPE: TrainingType = 'stretching';

/**
 * `training.qualifiedDays {type}` (ticket 003): one contribution (value 1) per
 * qualified day — a day with ≥ 1 fully completed session of `params.type`
 * (default `stretching`). Its calendar days are the days elapsed in the goal
 * year, so a CALENDAR goal with factor 0.95 reads "attend 95% of the days so
 * far" — no schedule, rest days or freezes.
 */
@Injectable()
export class TrainingQualifiedDaysSource implements ContributionSource {
  readonly key = 'training.qualifiedDays';
  private readonly logger = new Logger(TrainingQualifiedDaysSource.name);

  constructor(private readonly qualifiedDays: QualifiedDaysReader) {}

  /** Server clock — decides "today" (in Polish time). */
  now(): Date {
    return new Date();
  }

  /** Qualified days up to today, dated by the day's earliest complete session. */
  async emit(context: ContributionContext): Promise<Contribution[]> {
    const today = polishCalendarDay(this.now());
    const days = await this.qualifiedDays.read(
      context.userId,
      this.typeOf(context),
    );
    return days
      .filter((qualifiedDay) => qualifiedDay.day <= today)
      .map((qualifiedDay) => ({
        eventDate: qualifiedDay.firstStartedAt,
        value: 1,
        ref: qualifiedDay.day,
      }));
  }

  /** Calendar days elapsed in the goal year (today counts once qualified). */
  async qualifyingDays(context: ContributionContext): Promise<number> {
    const days = await this.qualifiedDays.read(
      context.userId,
      this.typeOf(context),
    );
    return trainingAttendance(
      days.map((qualifiedDay) => qualifiedDay.day),
      context.year,
      this.now(),
    ).elapsedDays;
  }

  private typeOf(context: ContributionContext): TrainingType {
    const type = context.params['type'];
    if (type === undefined) return DEFAULT_TRAINING_TYPE;
    if (isTrainingType(type)) return type;
    this.logger.warn(
      `Goal ${context.goalId} has an invalid training type ${String(type)} — measuring ${DEFAULT_TRAINING_TYPE}`,
    );
    return DEFAULT_TRAINING_TYPE;
  }
}
