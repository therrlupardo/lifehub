import type { RoutineItemDto } from '../training.service';

/** Seconds attributed to a single rep for the total-time estimate only. */
const SEC_PER_REP = 3;

/** Length of the one-off "Przygotuj się" countdown before the first set. */
const PREPARE_MS = 5000;

/** Not exported: only used within this file — `PlayerStep`/`PlayerCue` (which
 * embed it structurally) are the actual public surface. */
type StepKind = 'work' | 'rest';

/** One tick of the session: either one set of an exercise, or the rest that
 * follows it. Rep-based work steps carry `durationMs: null` — they only
 * complete when explicitly checked off. */
export interface PlayerStep {
  kind: StepKind;
  item: RoutineItemDto;
  itemIndex: number;
  /** 1-based set number within the item. */
  set: number;
  durationMs: number | null;
  done: boolean;
}

/** A cue fired by `tick()` for the caller to turn into audio/vibration. */
export type PlayerCue =
  | { type: 'countdown'; secondsLeft: 1 | 2 | 3 }
  | { type: 'phase'; kind: StepKind }
  | { type: 'finished' };

/** Not exported: only ever called while building steps for this engine. */
function fullStepMs(item: RoutineItemDto, kind: StepKind): number | null {
  if (kind === 'rest') return item.restS * 1000;
  if (item.durationS != null) return item.durationS * 1000;
  return null; // rep-based work: no timer
}

/** Estimated ms for a work step, timed or rep-based — used for total-remaining only.
 * Not exported: only ever called from this engine's own remaining-time math. */
function estimatedWorkMs(item: RoutineItemDto): number {
  return item.durationS != null
    ? item.durationS * 1000
    : (item.reps ?? 0) * SEC_PER_REP * 1000;
}

/** Builds the ordered step list from a routine's items: work/rest per set,
 * with no trailing rest after the very last set. Mirrors prototype 012's
 * `buildSteps`. Not exported: only the engine's constructor calls it — go
 * through `new TrainingPlayerEngine(items).steps` to inspect the result. */
function buildSteps(items: RoutineItemDto[]): PlayerStep[] {
  const steps: PlayerStep[] = [];
  items.forEach((item, itemIndex) => {
    for (let set = 1; set <= item.sets; set++) {
      steps.push({
        kind: 'work',
        item,
        itemIndex,
        set,
        durationMs: fullStepMs(item, 'work'),
        done: false,
      });
      steps.push({
        kind: 'rest',
        item,
        itemIndex,
        set,
        durationMs: fullStepMs(item, 'rest'),
        done: false,
      });
    }
  });
  if (steps.length > 0 && steps[steps.length - 1].kind === 'rest') {
    steps.pop();
  }
  return steps;
}

/**
 * Pure, DOM/timer-free workout state machine — a straight port of prototype
 * 012's `E` object. The component drives it with `tick(deltaMs)` from a
 * requestAnimationFrame loop (or a fake clock in tests) and reacts to the
 * `PlayerCue`s it returns for audio/vibration.
 */
export class TrainingPlayerEngine {
  readonly steps: PlayerStep[];
  index = 0;
  remainingMs: number | null = null;
  running = false;
  started = false;
  finished = false;
  /** True during the one-off "Przygotuj się" countdown at training start —
   * not a step: it never appears in `steps`, never counts as a set and is
   * left out of `totalRemainingMs()`. */
  preparing = false;
  /** Ms left of the prepare countdown; 0 outside the prepare phase. */
  prepareRemainingMs = 0;
  readonly prepareDurationMs = PREPARE_MS;

  private cued = new Set<number>();

  constructor(items: RoutineItemDto[]) {
    this.steps = buildSteps(items);
  }

  get currentStep(): PlayerStep | undefined {
    return this.steps[this.index];
  }

  /** True when the current step is a rep-based work step (no timer, explicit
   * check-off). False during the prepare countdown, which is always timed. */
  get isRepBased(): boolean {
    const st = this.currentStep;
    return (
      !this.preparing && !!st && st.kind === 'work' && st.durationMs === null
    );
  }

  /** Starts the session with the prepare countdown in front of step 0 (an
   * empty routine finishes straight away). */
  start(): PlayerCue[] {
    this.started = true;
    this.running = true;
    if (this.steps.length === 0) return this.enterStep();
    this.preparing = true;
    this.prepareRemainingMs = PREPARE_MS;
    this.cued = new Set();
    return [];
  }

  /** Ends the prepare countdown early (or on time) and enters set 1. */
  skipPrepare(): PlayerCue[] {
    if (!this.preparing) return [];
    this.preparing = false;
    this.prepareRemainingMs = 0;
    return this.enterStep();
  }

  private enterStep(): PlayerCue[] {
    const st = this.currentStep;
    this.cued = new Set();
    if (!st) {
      this.finished = true;
      this.running = false;
      this.remainingMs = null;
      return [{ type: 'finished' }];
    }
    this.remainingMs = st.durationMs;
    return [{ type: 'phase', kind: st.kind }];
  }

  /** Marks the current work step done (a no-op on a rest step) and advances.
   * During the prepare countdown it only skips the countdown into set 1. */
  next(): PlayerCue[] {
    if (this.preparing) return this.skipPrepare();
    const st = this.currentStep;
    if (st && st.kind === 'work') st.done = true;
    this.index++;
    return this.enterStep();
  }

  /** Steps back to the previous exercise, skipping its rest, and un-checks it. */
  back(): PlayerCue[] {
    if (this.preparing) return [];
    if (this.index === 0) return this.enterStep();
    this.index--;
    const st = this.steps[this.index];
    if (st?.kind === 'rest' && this.index > 0) this.index--;
    const target = this.steps[this.index];
    if (target) target.done = false;
    return this.enterStep();
  }

  togglePause(): void {
    if (this.finished || !this.started) return;
    this.running = !this.running;
  }

  /** Advances the clock by `deltaMs`; returns cues fired during this slice
   * (3-2-1 countdown ticks, plus whatever `next()` fires on step rollover —
   * or, at the end of the prepare countdown, set 1's phase cue). */
  tick(deltaMs: number): PlayerCue[] {
    if (!this.running) return [];
    if (this.preparing) {
      this.prepareRemainingMs -= deltaMs;
      const cues = this.countdownCues(this.prepareRemainingMs);
      if (this.prepareRemainingMs <= 0) cues.push(...this.skipPrepare());
      return cues;
    }
    if (this.remainingMs == null) return [];
    this.remainingMs -= deltaMs;
    const cues = this.countdownCues(this.remainingMs);
    if (this.remainingMs <= 0) {
      cues.push(...this.next());
    }
    return cues;
  }

  /** The 3-2-1 cue for a clock at `remainingMs`, each second fired once. */
  private countdownCues(remainingMs: number): PlayerCue[] {
    const secondsLeft = Math.ceil(remainingMs / 1000);
    if (
      secondsLeft < 1 ||
      secondsLeft > 3 ||
      this.cued.has(secondsLeft) ||
      remainingMs <= 0
    ) {
      return [];
    }
    this.cued.add(secondsLeft);
    return [{ type: 'countdown', secondsLeft: secondsLeft as 1 | 2 | 3 }];
  }

  /** Total ms remaining: current step's clock (or its estimate) plus every step after it. */
  totalRemainingMs(): number {
    const cur = this.currentStep;
    let total =
      cur == null
        ? 0
        : (this.remainingMs ??
          (cur.kind === 'work'
            ? estimatedWorkMs(cur.item)
            : (cur.durationMs ?? 0)));
    for (let i = this.index + 1; i < this.steps.length; i++) {
      const st = this.steps[i];
      total +=
        st.kind === 'work' ? estimatedWorkMs(st.item) : (st.durationMs ?? 0);
    }
    return total;
  }

  /** Ids of RoutineItems whose every set is checked off — what gets PATCHed as `itemsDone`. */
  itemsDone(): string[] {
    const byItem = new Map<string, { total: number; done: number }>();
    for (const st of this.steps) {
      if (st.kind !== 'work') continue;
      const entry = byItem.get(st.item.id) ?? { total: 0, done: 0 };
      entry.total++;
      if (st.done) entry.done++;
      byItem.set(st.item.id, entry);
    }
    return [...byItem.entries()]
      .filter(([, v]) => v.total > 0 && v.done === v.total)
      .map(([id]) => id);
  }

  /** The next upcoming exercise (work step) after the current index, for the rest screen's "Next:" line. */
  upcomingWork(): PlayerStep | undefined {
    return this.steps.slice(this.index + 1).find((s) => s.kind === 'work');
  }
}
