import type { TrainingStreak } from './streak';
import type { TrainingType } from './types';

// Wire contract of the training streak API (#19), shared by the API and the web app.

/**
 * `GET /api/training/streak[?type=…]` — the live home-training streak (Polish
 * time). Without `type` every training type counts: a day qualifies once any
 * home training was fully completed.
 */
export interface TrainingStreakView extends TrainingStreak {
  /** The training type the streak was filtered to, or `null` for all types. */
  type: TrainingType | null;
}
