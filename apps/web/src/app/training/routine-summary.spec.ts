import type { RoutineItemDto } from './training.service';
import { formatRoutineSummary, routineSummary } from './routine-summary';

function item(overrides: Partial<RoutineItemDto> = {}): RoutineItemDto {
  return {
    id: 'i1',
    order: 0,
    sets: 1,
    durationS: null,
    reps: null,
    restS: 0,
    loadKg: null,
    exercise: { id: 'ex1', name: 'Plank', description: '', media: [] },
    ...overrides,
  };
}

describe('routineSummary', () => {
  it('counts exercises and sums sets across items', () => {
    const summary = routineSummary([
      item({ sets: 2, durationS: 45, restS: 15 }),
      item({ id: 'i2', sets: 3, reps: 8, restS: 30 }),
    ]);
    expect(summary.exerciseCount).toBe(2);
    expect(summary.setCount).toBe(5);
  });

  it('estimates minutes from timed items (duration + rest per set)', () => {
    // 2 sets * (45s + 15s) = 120s = 2min
    const summary = routineSummary([
      item({ sets: 2, durationS: 45, restS: 15 }),
    ]);
    expect(summary.minutes).toBe(2);
  });

  it('estimates minutes from rep-based items using the 3s/rep heuristic', () => {
    // 3 sets * (8 reps * 3s + 30s rest) = 3 * 54 = 162s = 2.7min -> rounds to 3
    const summary = routineSummary([item({ sets: 3, reps: 8, restS: 30 })]);
    expect(summary.minutes).toBe(3);
  });

  it('never estimates zero minutes for a non-empty routine', () => {
    const summary = routineSummary([item({ sets: 1, durationS: 5, restS: 0 })]);
    expect(summary.minutes).toBeGreaterThanOrEqual(1);
  });

  it('returns zeros for an empty routine', () => {
    const summary = routineSummary([]);
    expect(summary).toEqual({ exerciseCount: 0, setCount: 0, minutes: 1 });
  });
});

describe('formatRoutineSummary', () => {
  it('declines every count in Polish', () => {
    expect(
      formatRoutineSummary({ exerciseCount: 1, setCount: 3, minutes: 5 }),
    ).toBe('1 ćwiczenie, 3 serie, ~5 minut');
    expect(
      formatRoutineSummary({ exerciseCount: 6, setCount: 10, minutes: 22 }),
    ).toBe('6 ćwiczeń, 10 serii, ~22 minuty');
    expect(
      formatRoutineSummary({ exerciseCount: 12, setCount: 21, minutes: 1 }),
    ).toBe('12 ćwiczeń, 21 serii, ~1 minuta');
  });
});
