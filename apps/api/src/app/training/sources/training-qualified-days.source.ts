import { Injectable, Logger } from '@nestjs/common';
import {
  daysInCalendarYear,
  isTrainingType,
  polishCalendarDay,
  type Contribution,
  type TrainingType,
} from '@lifehub/domain';
import type {
  ContributionContext,
  ContributionSource,
} from '../../goals/contribution-source';
import { QualifiedDaysReader } from '../qualified-days.reader';

/**
 * `training.qualifiedDays {type?}` (ticket 003): one contribution (value 1)
 * per qualified day — a day with ≥ 1 fully completed session of `params.type`,
 * or of any training type when the goal carries no `type`. Its calendar days
 * are all the days of the goal year, so a CALENDAR goal with factor 0.95 reads
 * "train on 347 of the 365 days" — no schedule, rest days or freezes.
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

  /** Every calendar day of the goal year: 365, or 366 in a leap year. */
  async calendarDays(context: ContributionContext): Promise<number> {
    return daysInCalendarYear(context.year);
  }

  /** The measured training type, or `undefined` for every type. */
  private typeOf(context: ContributionContext): TrainingType | undefined {
    const type = context.params['type'];
    if (type === undefined || isTrainingType(type)) return type;
    this.logger.warn(
      `Goal ${context.goalId} has an invalid training type ${String(type)} — measuring every training type`,
    );
    return undefined;
  }
}
