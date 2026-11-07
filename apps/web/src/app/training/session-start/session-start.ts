import { toSignal } from '@angular/core/rxjs-interop';
import { HttpContext, httpResource } from '@angular/common/http';
import {
  Component,
  computed,
  inject,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import type { Exercise } from '@lifehub/domain';
import { DoseLabelPipe } from '../../shared/dose-label/dose-label.pipe';
import { ExerciseHelp } from '../exercise-help/exercise-help';
import { AudioCueService } from '../player/audio-cue.service';
import { TrainingPlayer } from '../player/training-player';
import { formatRoutineSummary, routineSummary } from '@lifehub/domain';
import { TRAINING_TYPE_LABEL } from '../routine-summary';
import {
  RoutineDto,
  TrainingService,
  TrainingSessionDto,
} from '../training.service';
import { BackLink } from '../../shared/back-link/back-link';
import { ButtonModule } from 'primeng/button';
import { ROUTE_RESOURCE } from '../../errors/error.interceptor';

/**
 * Session-start screen (Etap 2 — home training): shows the chosen routine's
 * ordered items and a "Rozpocznij trening" button that POSTs a new session
 * and opens the player in place. Mirrors `goals-panel`'s httpResource pattern
 * for the routine fetch. Each item opens the exercise's "Jak to zrobić?"
 * help; "Edytuj" opens the routine editor.
 *
 * The player renders inline (no route change) rather than at its own URL:
 * the frozen API contract has no `GET /api/training/sessions/:id`, so a
 * session can't be reloaded from a deep link anyway — the in-page swap avoids
 * a route that would break on refresh.
 */
@Component({
  selector: 'lh-session-start',
  imports: [
    TrainingPlayer,
    DoseLabelPipe,
    BackLink,
    ButtonModule,
    ExerciseHelp,
    RouterLink,
  ],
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
    // The routine is what the page is about: a 404 shows the not-found page.
    return id
      ? {
          url: `/api/training/routines/${id}`,
          context: new HttpContext().set(ROUTE_RESOURCE, true),
        }
      : undefined;
  });

  /** The exercise whose "Jak to zrobić?" help is open. */
  protected readonly helpFor = signal<Exercise | null>(null);

  protected readonly starting = signal(false);
  protected readonly startError = signal(false);

  /** "Rozciąganie, 6 ćwiczeń, 10 serii, ~10 minut". */
  protected readonly subtitle = computed(() => {
    const routine = this.routine.value();
    if (!routine) return null;
    const summary = formatRoutineSummary(routineSummary(routine.items));
    return `${TRAINING_TYPE_LABEL[routine.type]}, ${summary}`;
  });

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
