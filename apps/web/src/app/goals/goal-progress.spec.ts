import { GoalProgressPipe } from './goal-progress';
import { makeGoalView } from './goal-view.fixture';

describe('GoalProgressPipe', () => {
  const pipe = new GoalProgressPipe();

  it('prints current over target for a FIXED goal', () => {
    expect(pipe.transform(makeGoalView())).toBe('40 / 100');
  });

  it('prints attendance days over the whole-year target for a CALENDAR goal', () => {
    const goal = makeGoalView({
      year: 2026,
      sourceKey: 'training.qualifiedDays',
      targetKind: 'CALENDAR',
      targetValue: null,
      targetFactor: 0.95,
      state: { target: 347, current: 1, achieved: false },
    });
    expect(pipe.transform(goal)).toBe('1 / 347 dni · 95% z 365 dni');
  });

  it('counts 366 days in a leap year', () => {
    const goal = makeGoalView({
      year: 2028,
      sourceKey: 'training.qualifiedDays',
      targetKind: 'CALENDAR',
      targetValue: null,
      targetFactor: 0.9,
      state: { target: 330, current: 0, achieved: false },
    });
    expect(pipe.transform(goal)).toBe('0 / 330 dni · 90% z 366 dni');
  });
});
