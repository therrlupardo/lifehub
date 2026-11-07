import { GoalProgressPipe } from './goal-progress';
import { makeGoalView } from './goal-view.fixture';

describe('GoalProgressPipe', () => {
  const pipe = new GoalProgressPipe();

  it('prints current over target for a FIXED goal', () => {
    expect(pipe.transform(makeGoalView())).toBe('40 / 100');
  });

  it('prints attendance with the day count for a CALENDAR goal', () => {
    const goal = makeGoalView({
      sourceKey: 'training.qualifiedDays',
      targetKind: 'CALENDAR',
      targetValue: null,
      targetFactor: 0.95,
      state: { target: 0.95 * 358, current: 312, achieved: false },
    });
    expect(pipe.transform(goal)).toBe('87% / 95% · 312/358 dni');
  });

  it('prints no percent before the first counted day', () => {
    const goal = makeGoalView({
      sourceKey: 'training.qualifiedDays',
      targetKind: 'CALENDAR',
      targetValue: null,
      targetFactor: 0.9,
      state: { target: 0, current: 0, achieved: true },
    });
    expect(pipe.transform(goal)).toBe('— / 90% · 0/0 dni');
  });
});
