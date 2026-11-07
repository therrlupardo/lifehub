import type { TrainingAttendance, TrainingStreak } from './streak';
import type { TrainingType } from './types';

// Wire contract of the training streak API (#19), shared by the API and the web app.

/**
 * `GET /api/training/streak?type=…` — the live streak of one training type
 * plus its attendance in the current calendar year (Polish time).
 */
export interface TrainingStreakView extends TrainingStreak {
  type: TrainingType;
  attendance: TrainingAttendance;
}
