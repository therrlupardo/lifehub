import { computeGoalState, daysInYear, dayOfYear } from './engine';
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

describe('daysInYear / dayOfYear', () => {
  it('detects leap years', () => {
    expect(daysInYear(2026)).toBe(365);
    expect(daysInYear(2024)).toBe(366);
  });

  it('numbers days from 1', () => {
    expect(dayOfYear(at(2026, 1, 1))).toBe(1);
    expect(dayOfYear(at(2026, 12, 31))).toBe(365);
  });
});

describe('computeGoalState — CUMULATIVE', () => {
  it('sums in-year contributions and compares with GTE', () => {
    const state = computeGoalState({
      shape: 'CUMULATIVE',
      comparator: 'GTE',
      target: 500,
      contributions: [c(at(2026, 1, 5), 12), c(at(2026, 2, 20), 18)],
      year: 2026,
      asOf: at(2026, 4, 20),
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
      asOf: at(2026, 12, 31),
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
      asOf: at(2026, 6, 1),
    });
    expect(state.current).toBe(800);
    expect(state.achieved).toBe(true);
  });

  it('computes pace: expected = target × elapsed / total', () => {
    const state = computeGoalState({
      shape: 'CUMULATIVE',
      comparator: 'GTE',
      target: 365,
      contributions: [c(at(2026, 1, 1), 10)],
      year: 2026,
      asOf: at(2026, 1, 10), // day 10 → expected = 365 × 10/365 = 10
    });
    expect(state.pace).not.toBeNull();
    expect(state.pace?.expected).toBe(10);
    expect(state.pace?.currentToDate).toBe(10);
    expect(state.pace?.delta).toBe(0);
  });

  it('counts only contributions on or before asOf for currentToDate, all for current', () => {
    const state = computeGoalState({
      shape: 'CUMULATIVE',
      comparator: 'GTE',
      target: 100,
      contributions: [c(at(2026, 3, 1), 30), c(at(2026, 9, 1), 40)],
      year: 2026,
      asOf: at(2026, 6, 1),
    });
    expect(state.current).toBe(70); // annual — both contributions
    expect(state.pace?.currentToDate).toBe(30); // March only
  });

  it('freezes: asOf past the year-end → expected = target', () => {
    const state = computeGoalState({
      shape: 'CUMULATIVE',
      comparator: 'GTE',
      target: 500,
      contributions: [c(at(2026, 5, 1), 200)],
      year: 2026,
      asOf: at(2027, 3, 15),
    });
    expect(state.pace?.expected).toBe(500);
    expect(state.current).toBe(200);
  });

  it('yields expected = 0 when asOf is before the goal year', () => {
    const state = computeGoalState({
      shape: 'CUMULATIVE',
      comparator: 'GTE',
      target: 500,
      contributions: [c(at(2026, 5, 1), 200)],
      year: 2026,
      asOf: at(2025, 12, 15),
    });
    expect(state.pace?.expected).toBe(0);
    expect(state.pace?.currentToDate).toBe(0);
    expect(state.pace?.delta).toBe(0);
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
      asOf: at(2026, 4, 20),
    });
    expect(state.current).toBe(8);
    expect(state.achieved).toBe(true);
    expect(state.pace).toBeNull();
  });

  it('takes the minimum contribution with LTE (weight ≤ 78)', () => {
    const state = computeGoalState({
      shape: 'THRESHOLD',
      comparator: 'LTE',
      target: 78,
      contributions: [c(at(2026, 1, 15), 81), c(at(2026, 4, 15), 79)],
      year: 2026,
      asOf: at(2026, 4, 20),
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
      asOf: at(2026, 4, 20),
    });
    expect(state.current).toBeNull();
    expect(state.achieved).toBe(false);
  });
});
