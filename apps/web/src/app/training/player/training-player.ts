import {
  Component,
  inject,
  input,
  OnDestroy,
  OnInit,
  ViewEncapsulation,
} from '@angular/core';
import type { TrainingType } from '@lifehub/domain';
import { RoutineDto, TrainingService, TrainingSessionDto } from '../training.service';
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

const TYPE_LABEL: Record<TrainingType, string> = {
  stretching: 'Rozciąganie',
  strength: 'Siła',
  hangboard: 'Hangboard',
};

/**
 * Training player — port of prototype 012 v2 ("wielki zegar"): full-screen
 * phase color (green = exercise, indigo = rest, amber = rep-based set), huge
 * countdown, 3 icon-only round controls, and a screen tap that pauses (or, on
 * a rep-based set, completes it). Drives a plain `TrainingPlayerEngine` from a
 * `requestAnimationFrame` loop; zone.js patches `requestAnimationFrame`, so
 * every tick already triggers change detection — no extra signal plumbing
 * needed to keep the huge clock live.
 *
 * PWA technicals (all feature-detected, degrade silently): Wake Lock on
 * start/leave, WebAudio cues on interval boundaries (primed by the caller on
 * the "Start" gesture — see `AudioCueService`), and `navigator.vibrate`.
 */
@Component({
  selector: 'lh-training-player',
  imports: [],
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

  private rafId: number | null = null;
  private lastFrameTime: number | null = null;
  private wakeLock: WakeLockSentinelLike | null = null;
  private lastPatchedItemsDone = '[]';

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
      if (cue.type === 'countdown') {
        this.audioCue.beep(880, 0.09, 0.15);
        this.vibrate(40);
      } else if (cue.type === 'phase') {
        if (cue.kind === 'work') {
          this.audioCue.beep(760, 0.1, 0.2);
          this.vibrate([40, 40, 80]);
        } else {
          this.audioCue.beep(440, 0.16, 0.2);
          this.vibrate(60);
        }
      } else if (cue.type === 'finished') {
        this.audioCue.beep(660, 0.12);
        this.vibrate([80, 60, 80, 60, 200]);
      }
    }
    if (cues.length > 0) this.syncItemsDone();
  }

  private vibrate(pattern: number | number[]): void {
    if (typeof navigator === 'undefined' || !('vibrate' in navigator)) return; // iOS: no Vibration API
    try {
      navigator.vibrate(pattern);
    } catch {
      // degrade silently
    }
  }

  private async requestWakeLock(): Promise<void> {
    const nav = navigator as Navigator & {
      wakeLock?: { request(type: 'screen'): Promise<WakeLockSentinelLike> };
    };
    if (!nav.wakeLock) return;
    try {
      this.wakeLock = await nav.wakeLock.request('screen');
    } catch {
      this.wakeLock = null;
    }
  }

  private async releaseWakeLock(): Promise<void> {
    try {
      await this.wakeLock?.release();
    } catch {
      // already released / degrade silently
    }
    this.wakeLock = null;
  }

  /** PATCHes `itemsDone` whenever the checked-off set changes, so progress
   * survives the app being backgrounded mid-session. */
  private syncItemsDone(): void {
    const ids = this.engine.itemsDone();
    const key = JSON.stringify(ids);
    if (key === this.lastPatchedItemsDone) return;
    this.lastPatchedItemsDone = key;
    const sessionId = this.session().id;
    console.info(
      `[training] patching session ${sessionId} itemsDone=${ids.length}`,
    );
    this.training.updateSession(sessionId, { itemsDone: ids }).subscribe({
      error: () =>
        console.info(`[training] failed to patch session ${sessionId}`),
    });
  }

  // ---- template helpers -------------------------------------------------

  protected currentStep(): PlayerStep | undefined {
    return this.engine?.currentStep;
  }

  protected isRest(): boolean {
    return this.currentStep()?.kind === 'rest';
  }

  protected isRepBased(): boolean {
    return this.engine?.isRepBased ?? false;
  }

  protected running(): boolean {
    return this.engine?.running ?? false;
  }

  protected finished(): boolean {
    return this.engine?.finished ?? false;
  }

  protected typeLabel(): string {
    return TYPE_LABEL[this.routine().type];
  }

  /** Full-screen phase colors: green = exercise, indigo = rest, amber = rep-based set. */
  protected phaseClass(): string {
    const st = this.currentStep();
    if (!st) return '';
    if (st.kind === 'rest') return 'lh-player--rest';
    return st.durationMs == null ? 'lh-player--reps' : 'lh-player--work';
  }

  protected remainingLabel(): string {
    return this.fmt(this.engine?.remainingMs ?? 0);
  }

  protected totalRemainingLabel(): string {
    return `−${this.fmt(this.engine?.totalRemainingMs() ?? 0)}`;
  }

  /** 0-100% progress within the current timed step; 0 for rep-based sets. */
  protected stepPercent(): number {
    const st = this.currentStep();
    if (!st || st.durationMs == null) return 0;
    const remaining = Math.max(0, this.engine.remainingMs ?? 0);
    return Math.round(100 * (1 - remaining / st.durationMs));
  }

  /** One entry per SET across the whole routine (segment = set, per the spec). */
  protected segments(): { done: boolean; current: boolean }[] {
    if (!this.engine) return [];
    return this.engine.steps
      .filter((s) => s.kind === 'work')
      .map((s) => ({
        done: s.done,
        current: s === this.currentStep(),
      }));
  }

  protected upcomingLabel(): string | null {
    const next = this.engine?.upcomingWork();
    if (!next) return null;
    return `${next.item.exercise.name} · seria ${next.set}/${next.item.sets}`;
  }

  protected finishedItemSummary(): { name: string; done: number; total: number }[] {
    if (!this.engine) return [];
    return this.routine().items.map((item) => {
      const total = item.sets;
      const done = this.engine.steps.filter(
        (s) => s.kind === 'work' && s.item.id === item.id && s.done,
      ).length;
      return { name: item.exercise.name, done, total };
    });
  }

  protected onScreenTap(): void {
    if (this.isRepBased()) this.completeSet();
    else this.togglePause();
  }

  protected togglePause(): void {
    this.engine?.togglePause();
  }

  /** "Dalej" completes the current set (early-finish shortcut) — it never
   * skips without checking off. Also used by the ✓ button on rep-based sets. */
  protected completeSet(): void {
    if (!this.engine) return;
    this.handleCues(this.engine.next());
  }

  protected back(): void {
    if (!this.engine) return;
    this.handleCues(this.engine.back());
  }

  private fmt(ms: number): string {
    const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }
}
