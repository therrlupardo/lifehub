import type { RoutineItemDto } from '../training.service';
import { TrainingPlayerEngine } from './training-player-engine';

function item(overrides: Partial<RoutineItemDto> = {}): RoutineItemDto {
  return {
    id: 'item-1',
    order: 0,
    sets: 2,
    durationS: 10,
    reps: null,
    restS: 5,
    loadKg: null,
    exercise: {
      id: 'ex-1',
      name: 'Plank',
      description: '',
      bodyParts: [],
      trainingTypes: ['stretching'],
      helpUrl: null,
    },
    ...overrides,
  };
}

// `buildSteps` is module-local (not exported) — it's exercised here through
// the engine's public `steps` array rather than imported directly.
describe('TrainingPlayerEngine steps', () => {
  it('interleaves work/rest per set and drops the trailing rest', () => {
    const engine = new TrainingPlayerEngine([item({ sets: 2 })]);
    expect(engine.steps.map((s) => s.kind)).toEqual(['work', 'rest', 'work']);
    expect(engine.steps.map((s) => s.set)).toEqual([1, 1, 2]);
  });

  it('concatenates steps across items in order', () => {
    const engine = new TrainingPlayerEngine([
      item({ id: 'a', sets: 1 }),
      item({ id: 'b', sets: 1 }),
    ]);
    expect(engine.steps.map((s) => s.item.id)).toEqual(['a', 'a', 'b']);
  });
});

describe('TrainingPlayerEngine', () => {
  it('enters the first step on start and fires a phase cue', () => {
    const engine = new TrainingPlayerEngine([item({ sets: 1 })]);
    const cues = engine.start();
    expect(engine.started).toBe(true);
    expect(engine.running).toBe(true);
    expect(engine.currentStep?.kind).toBe('work');
    expect(engine.remainingMs).toBe(10_000);
    expect(cues).toEqual([{ type: 'phase', kind: 'work' }]);
  });

  it('counts down and auto-advances a timed step when it hits zero', () => {
    const engine = new TrainingPlayerEngine([item({ sets: 1, durationS: 2 })]);
    engine.start();
    // 2s duration: tick to 1s left fires countdown cue.
    let cues = engine.tick(1000);
    expect(cues).toContainEqual({ type: 'countdown', secondsLeft: 1 });
    // Remaining tick crosses zero -> auto next() -> finished (no rest after last step).
    cues = engine.tick(1000);
    expect(engine.finished).toBe(true);
    expect(cues.some((c) => c.type === 'finished')).toBe(true);
  });

  it('never auto-completes a rep-based set from tick()', () => {
    const engine = new TrainingPlayerEngine([
      item({ sets: 1, durationS: null, reps: 8 }),
    ]);
    engine.start();
    expect(engine.isRepBased).toBe(true);
    expect(engine.remainingMs).toBeNull();
    const cues = engine.tick(60_000);
    expect(cues).toEqual([]);
    expect(engine.finished).toBe(false);
  });

  it('next() checks off the current work step and advances past its rest', () => {
    const engine = new TrainingPlayerEngine([item({ sets: 1, durationS: 5 })]);
    engine.start();
    engine.next(); // completes the only set -> no rest after it -> finished
    expect(engine.itemsDone()).toEqual(['item-1']);
    expect(engine.finished).toBe(true);
  });

  it('back() steps to the previous exercise, skipping the rest, and un-checks it', () => {
    const engine = new TrainingPlayerEngine([
      item({ id: 'a', sets: 1, durationS: 5 }),
      item({ id: 'b', sets: 1, durationS: 5 }),
    ]);
    engine.start();
    engine.next(); // a's set done -> enters a's rest
    engine.next(); // rest elapses (manual next) -> enters b's work step
    expect(engine.currentStep?.item.id).toBe('b');
    expect(engine.itemsDone()).toEqual(['a']);

    engine.back();
    expect(engine.currentStep?.item.id).toBe('a');
    expect(engine.itemsDone()).toEqual([]);
  });

  it('togglePause is a no-op before start or after finish', () => {
    const engine = new TrainingPlayerEngine([item({ sets: 1 })]);
    engine.togglePause();
    expect(engine.running).toBe(false);
    engine.start();
    engine.togglePause();
    expect(engine.running).toBe(false);
    engine.togglePause();
    expect(engine.running).toBe(true);
  });

  it('itemsDone only reports an item once every one of its sets is checked off', () => {
    const engine = new TrainingPlayerEngine([
      item({ id: 'a', sets: 2, durationS: 5 }),
    ]);
    engine.start();
    engine.next(); // set 1 done, rest entered
    expect(engine.itemsDone()).toEqual([]);
    engine.next(); // rest -> set 2
    engine.next(); // set 2 done
    expect(engine.itemsDone()).toEqual(['a']);
  });

  it('totalRemainingMs sums the current step plus every step after it', () => {
    const engine = new TrainingPlayerEngine([
      item({ sets: 2, durationS: 10, restS: 5 }),
    ]);
    engine.start();
    // steps: work(10s) rest(5s) work(10s) -> total 25s at the very start
    expect(engine.totalRemainingMs()).toBe(25_000);
    engine.tick(4000);
    expect(engine.totalRemainingMs()).toBe(21_000);
  });

  it('estimates rep-based total time at 3s/rep without affecting completion', () => {
    const engine = new TrainingPlayerEngine([
      item({ sets: 1, durationS: null, reps: 10, restS: 0 }),
    ]);
    engine.start();
    expect(engine.totalRemainingMs()).toBe(30_000);
  });

  it('upcomingWork finds the next work step after the current index', () => {
    const engine = new TrainingPlayerEngine([
      item({ id: 'a', sets: 1, durationS: 5 }),
      item({ id: 'b', sets: 1, durationS: 5 }),
    ]);
    engine.start();
    expect(engine.upcomingWork()?.item.id).toBe('b');
  });
});
