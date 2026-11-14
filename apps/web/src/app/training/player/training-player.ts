import {
  Component,
  computed,
  inject,
  input,
  OnDestroy,
  OnInit,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Exercise, TrainingStreakView } from '@lifehub/domain';
import { dayCountLabel } from '../../shared/attendance/attendance-labels';
import { ExerciseHelp } from '../exercise-help/exercise-help';
import { TRAINING_TYPE_LABEL } from '../routine-summary';
import {
  RoutineDto,
  TrainingService,
  TrainingSessionDto,
} from '../training.service';
import { AudioCueService } from './audio-cue.service';
import {
  PlayerCue,
  PlayerStep,
  TrainingPlayerEngine,
} from './training-player-engine';

/** Minimal shape for a screen-wake-lock sentinel — avoids depending on lib.dom's
 * (still-experimental) WakeLock types being present in every TS config. */
interface WakeLockSentinelLike {
  release(): Promise<void>;
}

/**
 * Training player — port of prototype 012 v2 ("wielki zegar"): full-screen
 * phase color (green = exercise, indigo = rest, amber = rep-based set), huge
 * countdown, 3 icon-only round controls, and a screen tap that pauses (or, on
 * a rep-based set, completes it; during the opening "Przygotuj się"
 * countdown, skips it). Drives a plain `TrainingPlayerEngine` from a
 * `requestAnimationFrame` loop.
 *
 * The engine itself is a plain, non-reactive class (mutated in place by
 * `tick()`/`next()`/`back()`), so every template-facing derivation below is a
 * `computed()` gated on a `frame` signal that `handleCues()` bumps exactly
 * once per handled tick (and once per user action like `back()`/
 * `completeSet()`/`togglePause()`) — that's what actually makes these values
 * reactive (a `computed()` with no signal read would just compute once and
 * cache forever), and it keeps the huge clock live under zoneless change
 * detection too.
 *
 * PWA technicals (all feature-detected, degrade silently — see the G3 debug
 * logs at each fallback): Wake Lock on start/leave, WebAudio cues on interval
 * boundaries (primed by the caller on the "Start" gesture — see
 * `AudioCueService`), and `navigator.vibrate`.
 */
@Component({
  selector: 'lh-training-player',
  imports: [ExerciseHelp, RouterLink],
  templateUrl: './training-player.html',
  styleUrl: './training-player.scss',
  encapsulation: ViewEncapsulation.None,
})
export class TrainingPlayer implements OnInit, OnDestroy {
  readonly routine = input.required<RoutineDto>();
  readonly session = input.required<TrainingSessionDto>();

  private readonly training = inject(TrainingService);
  private readonly audioCue = inject(AudioCueService);

  protected engine!: TrainingPlayerEngine;

  /** Bumped by `handleCues()` and `togglePause()` so the `computed()`s below
   * re-evaluate — see the class doc comment for why this is needed at all. */
  private readonly frame = signal(0);

  private rafId: number | null = null;
  private lastFrameTime: number | null = null;
  private wakeLock: WakeLockSentinelLike | null = null;
  private readonly lastPatchedItemsDone = signal('[]');
  /** The home-training streak, fetched once the final PATCH confirms completion. */
  private readonly streak = signal<TrainingStreakView | null>(null);

  ngOnInit(): void {
    this.engine = new TrainingPlayerEngine(this.routine().items);
    void this.requestWakeLock();
    this.handleCues(this.engine.start());
    this.rafId = requestAnimationFrame(this.loop);
  }

  ngOnDestroy(): void {
    if (this.rafId != null) cancelAnimationFrame(this.rafId);
    void this.releaseWakeLock();
  }

  private readonly loop = (now: number): void => {
    if (this.lastFrameTime != null) {
      const delta = now - this.lastFrameTime;
      this.handleCues(this.engine.tick(delta));
    }
    this.lastFrameTime = now;
    if (!this.engine.finished) {
      this.rafId = requestAnimationFrame(this.loop);
    } else {
      void this.releaseWakeLock();
    }
  };

  private handleCues(cues: PlayerCue[]): void {
    for (const cue of cues) {
      switch (cue.type) {
        case 'countdown':
          this.audioCue.beep(880, 0.09, 0.15);
          this.vibrate(40);
          break;
        case 'phase':
          if (cue.kind === 'work') {
            this.audioCue.beep(760, 0.1, 0.2);
            this.vibrate([40, 40, 80]);
          } else {
            this.audioCue.beep(440, 0.16, 0.2);
            this.vibrate(60);
          }
          break;
        case 'finished':
          this.audioCue.beep(660, 0.12);
          this.vibrate([80, 60, 80, 60, 200]);
          break;
      }
    }
    if (cues.length > 0) this.syncItemsDone();
    this.frame.update((n) => n + 1);
  }

  private vibrate(pattern: number | number[]): void {
    if (typeof navigator === 'undefined' || !('vibrate' in navigator)) return; // iOS: no Vibration API
    try {
      navigator.vibrate(pattern);
    } catch (err) {
      console.debug(
        '[training] navigator.vibrate failed — degrading silently',
        err,
      );
    }
  }

  private async requestWakeLock(): Promise<void> {
    const nav = navigator as Navigator & {
      wakeLock?: { request(type: 'screen'): Promise<WakeLockSentinelLike> };
    };
    if (!nav.wakeLock) {
      console.debug(
        '[training] Wake Lock API unavailable — screen may sleep mid-session',
      );
      return;
    }
    try {
      this.wakeLock = await nav.wakeLock.request('screen');
    } catch (err) {
      console.debug(
        '[training] wake lock request failed — degrading silently',
        err,
      );
      this.wakeLock = null;
    }
  }

  private async releaseWakeLock(): Promise<void> {
    try {
      await this.wakeLock?.release();
    } catch (err) {
      console.debug(
        '[training] wake lock already released — degrading silently',
        err,
      );
    }
    this.wakeLock = null;
  }

  /** PATCHes `itemsDone` whenever the checked-off set changes, so progress
   * survives the app being backgrounded mid-session. */
  private syncItemsDone(): void {
    const ids = this.engine.itemsDone();
    const key = JSON.stringify(ids);
    if (key === this.lastPatchedItemsDone()) return;
    this.lastPatchedItemsDone.set(key);
    const sessionId = this.session().id;
    console.info(
      `[training] patching session ${sessionId} itemsDone=${ids.length}`,
    );
    this.training.updateSession(sessionId, { itemsDone: ids }).subscribe({
      next: (session) => {
        if (session.complete) this.loadStreak();
      },
      error: () =>
        console.info(`[training] failed to patch session ${sessionId}`),
    });
  }

  /** Loads the live home-training streak (every training type, like the
   * streak tile) for the finished screen — the server has just confirmed the
   * session complete, so the streak already includes today. */
  private loadStreak(): void {
    this.training.streak().subscribe({
      next: (streak) => this.streak.set(streak),
      error: (err) =>
        console.warn(
          '[training] failed to load the home-training streak — the finished screen shows none',
          err,
        ),
    });
  }

  // region template helpers

  protected readonly currentStep = computed<PlayerStep | undefined>(() => {
    this.frame();
    return this.engine?.currentStep;
  });

  /** The one-off "Przygotuj się" countdown before set 1. */
  protected readonly preparing = computed(() => {
    this.frame();
    return this.engine?.preparing ?? false;
  });

  protected readonly isRest = computed(
    () => this.currentStep()?.kind === 'rest',
  );

  protected readonly isRepBased = computed(() => {
    this.frame();
    return this.engine?.isRepBased ?? false;
  });

  protected readonly running = computed(() => {
    this.frame();
    return this.engine?.running ?? false;
  });

  protected readonly finished = computed(() => {
    this.frame();
    return this.engine?.finished ?? false;
  });

  /** "Streak: 37 dni · rekord 52 dni", or `null` until the streak arrives. */
  protected readonly streakLabel = computed(() => {
    const streak = this.streak();
    if (!streak) return null;
    return `Streak: ${dayCountLabel(streak.current)} · rekord ${dayCountLabel(streak.longest)}`;
  });

  protected typeLabel(): string {
    return TRAINING_TYPE_LABEL[this.routine().type];
  }

  /** Full-screen phase colors: green = exercise, indigo = rest, amber =
   * rep-based set; the prepare countdown has its own skin. */
  protected readonly phaseClass = computed(() => {
    if (this.preparing()) return 'lh-player--prepare';
    const step = this.currentStep();
    if (!step) return '';
    if (step.kind === 'rest') return 'lh-player--rest';
    return step.durationMs == null ? 'lh-player--reps' : 'lh-player--work';
  });

  protected readonly remainingLabel = computed(() => {
    this.frame();
    return formatClock(this.engine?.remainingMs ?? 0);
  });

  /** Whole seconds left of the prepare countdown, e.g. "5", "4"… */
  protected readonly prepareSecondsLabel = computed(() => {
    this.frame();
    const remainingMs = Math.max(0, this.engine?.prepareRemainingMs ?? 0);
    return String(Math.ceil(remainingMs / 1000));
  });

  protected readonly totalRemainingLabel = computed(() => {
    this.frame();
    return `−${formatClock(this.engine?.totalRemainingMs() ?? 0)}`;
  });

  /** 0-100% progress within the current timed step (or the prepare
   * countdown); 0 for rep-based sets. */
  protected readonly stepPercent = computed(() => {
    this.frame();
    if (this.preparing()) {
      const remaining = Math.max(0, this.engine.prepareRemainingMs);
      return Math.round(100 * (1 - remaining / this.engine.prepareDurationMs));
    }
    const step = this.currentStep();
    if (!step || step.durationMs == null) return 0;
    const remaining = Math.max(0, this.engine.remainingMs ?? 0);
    return Math.round(100 * (1 - remaining / step.durationMs));
  });

  /** One entry per SET across the whole routine (segment = set, per the
   * spec). No segment is current during the prepare countdown — it is not a set. */
  protected readonly segments = computed(() => {
    this.frame();
    if (!this.engine) return [];
    const current = this.preparing() ? undefined : this.currentStep();
    return this.engine.steps
      .filter((step) => step.kind === 'work')
      .map((step) => ({
        done: step.done,
        current: step === current,
      }));
  });

  protected readonly upcomingLabel = computed(() => {
    this.frame();
    const next = this.engine?.upcomingWork();
    if (!next) return null;
    return `${next.item.exercise.name} · seria ${next.set}/${next.item.sets}`;
  });

  protected readonly finishedItemSummary = computed(() => {
    this.frame();
    if (!this.engine) return [];
    return this.routine().items.map((item) => {
      const total = item.sets;
      const done = this.engine.steps.filter(
        (step) => step.kind === 'work' && step.item.id === item.id && step.done,
      ).length;
      return { name: item.exercise.name, done, total };
    });
  });

  /** The exercise the "Jak to zrobić?" button explains: the current one, or
   * — during a rest — the one coming next. */
  protected readonly helpExercise = computed<Exercise | null>(() => {
    const step = this.currentStep();
    if (!step) return null;
    if (step.kind === 'work') return step.item.exercise;
    return this.engine?.upcomingWork()?.item.exercise ?? null;
  });

  /** The exercise whose help dialog is open. */
  protected readonly helpOpenFor = signal<Exercise | null>(null);

  /** Opens the help; a running clock is paused first so the set isn't lost
   * while reading (the pause veil resumes it as usual). */
  protected openHelp(): void {
    const exercise = this.helpExercise();
    if (!exercise) return;
    if (this.running() && !this.isRepBased()) this.togglePause();
    this.helpOpenFor.set(exercise);
  }

  /** Screen tap: skips the prepare countdown, completes a rep-based set,
   * otherwise pauses. */
  protected onScreenTap(): void {
    if (this.preparing()) this.skipPrepare();
    else if (this.isRepBased()) this.completeSet();
    else this.togglePause();
  }

  protected skipPrepare(): void {
    if (!this.engine) return;
    this.handleCues(this.engine.skipPrepare());
  }

  protected togglePause(): void {
    this.engine?.togglePause();
    this.frame.update((n) => n + 1);
  }

  /** "Dalej" completes the current set (early-finish shortcut) — it never
   * skips without checking off (during the prepare countdown it just starts
   * set 1). Also used by the ✓ button on rep-based sets. */
  protected completeSet(): void {
    if (!this.engine) return;
    this.handleCues(this.engine.next());
  }

  protected back(): void {
    if (!this.engine) return;
    this.handleCues(this.engine.back());
  }

  // endregion
}

/** mm:ss clock for a millisecond duration, e.g. `125_000` -> `"2:05"`. Module-local:
 * only this component's remaining/total labels render a clock this way. */
function formatClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}
