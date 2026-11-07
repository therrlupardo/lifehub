import { Injectable, Logger } from '@nestjs/common';
import {
  goalYearOf,
  trainingAttendance,
  trainingStreak,
  type TrainingStreakView,
  type TrainingType,
} from '@lifehub/domain';
import { QualifiedDaysReader } from './qualified-days.reader';

/**
 * The live motivational streak and the current year's attendance of one
 * training type (ticket 003, #19). Pure functions over the qualified days —
 * nothing is stored.
 */
@Injectable()
export class TrainingStreakService {
  private readonly logger = new Logger(TrainingStreakService.name);

  constructor(private readonly qualifiedDays: QualifiedDaysReader) {}

  /** Server clock — decides "today" (in Polish time). */
  now(): Date {
    return new Date();
  }

  async streak(
    userId: string,
    type: TrainingType,
  ): Promise<TrainingStreakView> {
    const now = this.now();
    const days = (await this.qualifiedDays.read(userId, type)).map(
      (qualifiedDay) => qualifiedDay.day,
    );
    const view: TrainingStreakView = {
      type,
      ...trainingStreak(days, now),
      attendance: trainingAttendance(days, goalYearOf(now), now),
    };
    this.logger.log(
      `Streak of ${type} for user ${userId}: current=${view.current}, longest=${view.longest}`,
    );
    return view;
  }
}
