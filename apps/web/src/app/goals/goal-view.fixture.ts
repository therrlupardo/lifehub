import type { GoalView } from '@lifehub/domain';

/**
 * Test-only builder of a `GoalView` (a CUMULATIVE sessions goal, 40/100) for
 * the goal specs; override any field per case.
 */
export function makeGoalView(overrides: Partial<GoalView> = {}): GoalView {
  return {
    id: 'goal-1',
    name: 'Sesje w 2026',
    year: 2026,
    sourceKey: 'climbing.sessions',
    params: {},
    shape: 'CUMULATIVE',
    comparator: 'GTE',
    targetKind: 'FIXED',
    targetValue: 100,
    targetFactor: null,
    editability: 'OPEN',
    display: null,
    state: {
      target: 100,
      current: 40,
      achieved: false,
    },
    ...overrides,
  };
}
