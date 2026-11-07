import { Injectable, Logger } from '@nestjs/common';
import {
  trainingStreak,
  type TrainingStreakView,
  type TrainingType,
} from '@lifehub/domain';
import { QualifiedDaysReader } from './qualified-days.reader';

/**
 * The live motivational home-training streak (ticket 003, #19): a day counts
 * once any home training (or one `type`, when filtered) was fully completed.
 * A pure function over the qualified days — nothing is stored.
 */
@Injectable()
export class TrainingStreakService {
  private readonly logger = new Logger(TrainingStreakService.name);

  constructor(private readonly qualifiedDays: QualifiedDaysReader) {}

  /** Server clock — decides "today" (in Polish time). */
  now(): Date {
    return new Date();
  }

  /** The streak over every training type, or only `type` when given. */
  async streak(
    userId: string,
    type?: TrainingType,
  ): Promise<TrainingStreakView> {
    const days = (await this.qualifiedDays.read(userId, type)).map(
      (qualifiedDay) => qualifiedDay.day,
    );
    const view: TrainingStreakView = {
      type: type ?? null,
      ...trainingStreak(days, this.now()),
    };
    this.logger.log(
      `Streak of ${type ?? 'any-type'} training for user ${userId}: current=${view.current}, longest=${view.longest}`,
    );
    return view;
  }
}
