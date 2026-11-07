import { calendarTarget, computeGoalState } from './engine';

describe('calendarTarget', () => {
  it('rounds the share of calendar days up to whole days', () => {
    expect(calendarTarget(0.95, 365)).toBe(347);
    expect(calendarTarget(0.95, 366)).toBe(348);
    expect(calendarTarget(1, 365)).toBe(365);
  });

  it('ignores float noise instead of adding a day', () => {
    // 0.2 × 365 = 73.00000000000001 in floating point.
    expect(calendarTarget(0.2, 365)).toBe(73);
  });
});
import type { Contribution } from './types';

// Local-component dates keep the tests deterministic regardless of the
// runner's timezone (the engine buckets by local calendar year).
const at = (y: number, month: number, day: number): Date =>
  new Date(y, month - 1, day);

const c = (date: Date, value: number, ref = 'r'): Contribution => ({
  eventDate: date,
  value,
  ref,
});

describe('computeGoalState — CUMULATIVE', () => {
  it('sums in-year contributions and compares with GTE', () => {
    const state = computeGoalState({
      shape: 'CUMULATIVE',
      comparator: 'GTE',
      target: 500,
      contributions: [c(at(2026, 1, 5), 12), c(at(2026, 2, 20), 18)],
      year: 2026,
    });
    expect(state.current).toBe(30);
    expect(state.achieved).toBe(false);
    expect(state.target).toBe(500);
  });

  it('is achieved when the sum reaches the target', () => {
    const state = computeGoalState({
      shape: 'CUMULATIVE',
      comparator: 'GTE',
      target: 12,
      contributions: Array.from({ length: 12 }, (_, i) =>
        c(at(2026, (i % 9) + 1, 1), 1, `b${i}`),
      ),
      year: 2026,
    });
    expect(state.current).toBe(12);
    expect(state.achieved).toBe(true);
  });

  it('is achieved with LTE when the sum stays under the cap', () => {
    const state = computeGoalState({
      shape: 'CUMULATIVE',
      comparator: 'LTE',
      target: 1000,
      contributions: [c(at(2026, 2, 1), 300), c(at(2026, 5, 1), 500)],
      year: 2026,
    });
    expect(state.current).toBe(800);
    expect(state.achieved).toBe(true);
  });

  it('ignores contributions outside the goal year', () => {
    const state = computeGoalState({
      shape: 'CUMULATIVE',
      comparator: 'GTE',
      target: 100,
      contributions: [
        c(at(2025, 12, 31), 50),
        c(at(2026, 3, 1), 30),
        c(at(2027, 1, 1), 40),
      ],
      year: 2026,
    });
    expect(state.current).toBe(30);
    expect(state.achieved).toBe(false);
  });
});

describe('computeGoalState — THRESHOLD', () => {
  it('takes the maximum contribution with GTE and is achieved', () => {
    const state = computeGoalState({
      shape: 'THRESHOLD',
      comparator: 'GTE',
      target: 8,
      contributions: [c(at(2026, 1, 10), 6), c(at(2026, 3, 15), 8)],
      year: 2026,
    });
    expect(state.current).toBe(8);
    expect(state.achieved).toBe(true);
  });

  it('takes the minimum contribution with LTE (weight ≤ 78)', () => {
    const state = computeGoalState({
      shape: 'THRESHOLD',
      comparator: 'LTE',
      target: 78,
      contributions: [c(at(2026, 1, 15), 81), c(at(2026, 4, 15), 79)],
      year: 2026,
    });
    expect(state.current).toBe(79);
    expect(state.achieved).toBe(false);
  });

  it('returns current = null, achieved = false when there are no contributions', () => {
    const state = computeGoalState({
      shape: 'THRESHOLD',
      comparator: 'GTE',
      target: 8,
      contributions: [],
      year: 2026,
    });
    expect(state.current).toBeNull();
    expect(state.achieved).toBe(false);
  });
});
