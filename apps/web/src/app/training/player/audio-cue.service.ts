import { Injectable } from '@angular/core';

/**
 * Thin WebAudio wrapper for the player's tones — 3-2-1 countdown ticks and the
 * phase-change beep (high = exercise, low = rest). `AudioContext` requires a
 * user gesture to start, so `init()` must be called synchronously from the
 * "Rozpocznij trening" click handler, not later inside an HTTP callback.
 * Feature-detected: silently does nothing where `AudioContext` is unavailable.
 */
@Injectable({ providedIn: 'root' })
export class AudioCueService {
  private ctx: AudioContext | null = null;

  /** Creates (or resumes) the audio context — call from the start button's click handler. */
  init(): void {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) {
      console.debug(
        '[training] AudioContext unavailable — audio cues disabled',
      );
      return; // no WebAudio support — degrade silently
    }
    if (!this.ctx) {
      try {
        this.ctx = new Ctor();
      } catch (err) {
        console.debug('[training] failed to create AudioContext', err);
        this.ctx = null;
        return;
      }
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  /** Plays a short sine tone; a no-op if the context was never initialised. */
  beep(freq: number, durationS: number, gain = 0.2): void {
    const ctx = this.ctx;
    if (!ctx) {
      console.debug('[training] beep skipped — AudioContext not initialised');
      return;
    }
    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();
    osc.frequency.value = freq;
    osc.type = 'sine';
    gainNode.gain.value = gain;
    osc.connect(gainNode);
    gainNode.connect(ctx.destination);
    osc.start();
    gainNode.gain.setTargetAtTime(0, ctx.currentTime + durationS, 0.02);
    osc.stop(ctx.currentTime + durationS + 0.15);
  }
}
