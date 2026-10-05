import { toSignal } from '@angular/core/rxjs-interop';
import { httpResource } from '@angular/common/http';
import {
  Component,
  computed,
  inject,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import type { TrainingType } from '@lifehub/domain';
import { DoseLabelPipe } from '../../shared/dose-label/dose-label.pipe';
import { AudioCueService } from '../player/audio-cue.service';
import { TrainingPlayer } from '../player/training-player';
import { routineSummary } from '../routine-summary';
import {
  RoutineDto,
  TrainingService,
  TrainingSessionDto,
} from '../training.service';
import { BackLink } from '../../shared/back-link/back-link';

const TYPE_LABEL: Record<TrainingType, string> = {
  stretching: 'Rozciąganie',
  strength: 'Siła',
  hangboard: 'Hangboard',
};

/**
 * Session-start screen (Etap 2 — home training): shows the chosen routine's
 * ordered items and a "Rozpocznij trening" button that POSTs a new session
 * and opens the player in place. Mirrors `goals-panel`'s httpResource pattern
 * for the routine fetch.
 *
 * The player renders inline (no route change) rather than at its own URL:
 * the frozen API contract has no `GET /api/training/sessions/:id`, so a
 * session can't be reloaded from a deep link anyway — the in-page swap avoids
 * a route that would break on refresh.
 */
@Component({
  selector: 'lh-session-start',
  imports: [TrainingPlayer, DoseLabelPipe, BackLink],
  templateUrl: './session-start.html',
  styleUrl: './session-start.scss',
  encapsulation: ViewEncapsulation.None,
})
export class SessionStart {
  private readonly route = inject(ActivatedRoute);
  private readonly training = inject(TrainingService);
  private readonly audioCue = inject(AudioCueService);

  /** Set once the session is created; switches the view to the player. */
  protected readonly session = signal<TrainingSessionDto | null>(null);

  private readonly routineId = toSignal(this.route.paramMap, {
    initialValue: this.route.snapshot.paramMap,
  });

  protected readonly routine = httpResource<RoutineDto>(() => {
    const id = this.routineId().get('id');
    return id ? `/api/training/routines/${id}` : undefined;
  });

  protected readonly starting = signal(false);
  protected readonly startError = signal(false);

  protected readonly summary = computed(() => {
    const r = this.routine.value();
    return r ? routineSummary(r.items) : null;
  });

  protected typeLabel(type: TrainingType): string {
    return TYPE_LABEL[type];
  }

  /** Creates the session, then swaps this screen for the player.
   * The audio context is primed synchronously here, inside the click
   * handler — that's the "user gesture" WebAudio needs; priming it later
   * inside the HTTP callback would risk browsers refusing to start it. */
  protected startSession(): void {
    const r = this.routine.value();
    if (!r || this.starting()) return;
    this.audioCue.init();
    this.starting.set(true);
    this.startError.set(false);
    this.training
      .startSession({ routineId: r.id, startedAt: new Date() })
      .subscribe({
        next: (session) => this.session.set(session),
        error: () => {
          this.starting.set(false);
          this.startError.set(true);
        },
      });
  }
}
