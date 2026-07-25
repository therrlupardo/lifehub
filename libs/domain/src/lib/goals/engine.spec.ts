import { computeGoalState, daysInYear, dayOfYear } from './engine';
import type { Contribution } from './types';

const c = (eventDate: string, value: number, ref = 'r'): Contribution => ({
  eventDate,
  value,
  ref,
});

describe('daysInYear / dayOfYear', () => {
  it('rozpoznaje rok przestępny', () => {
    expect(daysInYear(2026)).toBe(365);
    expect(daysInYear(2024)).toBe(366);
  });

  it('liczy dzień roku od 1', () => {
    expect(dayOfYear('2026-01-01')).toBe(1);
    expect(dayOfYear('2026-12-31')).toBe(365);
  });
});

describe('computeGoalState — CUMULATIVE', () => {
  it('sumuje wkłady w roku i porównuje GTE', () => {
    const state = computeGoalState({
      shape: 'CUMULATIVE',
      comparator: 'GTE',
      target: 500,
      contributions: [c('2026-01-05', 12), c('2026-02-20', 18)],
      year: 2026,
      asOf: '2026-04-20',
    });
    expect(state.current).toBe(30);
    expect(state.achieved).toBe(false);
    expect(state.target).toBe(500);
  });

  it('osiąga cel gdy suma ≥ target', () => {
    const state = computeGoalState({
      shape: 'CUMULATIVE',
      comparator: 'GTE',
      target: 12,
      contributions: Array.from({ length: 12 }, (_, i) => c(`2026-0${(i % 9) + 1}-01`, 1, `b${i}`)),
      year: 2026,
      asOf: '2026-12-31',
    });
    expect(state.current).toBe(12);
    expect(state.achieved).toBe(true);
  });

  it('liczy tempo: expected = target × dni_upłynęło / dni_całość', () => {
    const state = computeGoalState({
      shape: 'CUMULATIVE',
      comparator: 'GTE',
      target: 365,
      contributions: [c('2026-01-01', 10)],
      year: 2026,
      asOf: '2026-01-10', // 10. dzień roku → expected = 365 × 10/365 = 10
    });
    expect(state.pace).not.toBeNull();
    expect(state.pace!.expected).toBe(10);
    expect(state.pace!.currentToDate).toBe(10);
    expect(state.pace!.delta).toBe(0);
  });

  it('current_do_dnia bierze tylko wkłady z eventDate ≤ asOf (a current roczny wszystkie)', () => {
    const state = computeGoalState({
      shape: 'CUMULATIVE',
      comparator: 'GTE',
      target: 100,
      contributions: [c('2026-03-01', 30), c('2026-09-01', 40)],
      year: 2026,
      asOf: '2026-06-01',
    });
    expect(state.current).toBe(70); // roczny — oba wkłady
    expect(state.pace!.currentToDate).toBe(30); // tylko marzec
  });

  it('zamrożenie: asOf za końcem roku → expected = target', () => {
    const state = computeGoalState({
      shape: 'CUMULATIVE',
      comparator: 'GTE',
      target: 500,
      contributions: [c('2026-05-01', 200)],
      year: 2026,
      asOf: '2027-03-15',
    });
    expect(state.pace!.expected).toBe(500);
    expect(state.current).toBe(200);
  });
});

describe('computeGoalState — THRESHOLD', () => {
  it('GTE bierze maksymalny wkład i osiąga cel', () => {
    const state = computeGoalState({
      shape: 'THRESHOLD',
      comparator: 'GTE',
      target: 8,
      contributions: [c('2026-01-10', 6), c('2026-03-15', 8)],
      year: 2026,
      asOf: '2026-04-20',
    });
    expect(state.current).toBe(8);
    expect(state.achieved).toBe(true);
    expect(state.pace).toBeNull();
  });

  it('LTE bierze minimalny wkład (waga ≤ 78)', () => {
    const state = computeGoalState({
      shape: 'THRESHOLD',
      comparator: 'LTE',
      target: 78,
      contributions: [c('2026-01-15', 81), c('2026-04-15', 79)],
      year: 2026,
      asOf: '2026-04-20',
    });
    expect(state.current).toBe(79);
    expect(state.achieved).toBe(false);
  });

  it('brak wkładów → current = null, achieved = false', () => {
    const state = computeGoalState({
      shape: 'THRESHOLD',
      comparator: 'GTE',
      target: 8,
      contributions: [],
      year: 2026,
      asOf: '2026-04-20',
    });
    expect(state.current).toBeNull();
    expect(state.achieved).toBe(false);
  });
});
