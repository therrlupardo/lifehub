import type { GoalState } from '@lifehub/domain';

/** A goal paired with its live computed state (GET /api/goals). */
export interface GoalWithState {
  id: string;
  name: string;
  state: GoalState;
}
