import {
  Component,
  computed,
  inject,
  input,
  output,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import type { Exercise } from '@lifehub/domain';
import { ButtonModule } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { IconField } from 'primeng/iconfield';
import { InputIcon } from 'primeng/inputicon';
import { InputTextModule } from 'primeng/inputtext';
import { switchMap, timer } from 'rxjs';
import { Icon } from '../../shared/icon/icon';
import { ExerciseForm } from '../exercise-form/exercise-form';
import { ExerciseHelp } from '../exercise-help/exercise-help';
import { TrainingService } from '../training.service';

/** What the picker dialog shows: the searchable library or the exercise form. */
type PickerMode =
  | { kind: 'browse' }
  | { kind: 'create' }
  | { kind: 'edit'; exercise: Exercise };

/** Pause after the last keystroke before the library is searched. */
const SEARCH_DEBOUNCE_MS = 250;

/** Rows rendered at once — the library has ~100 entries, a phone needs fewer. */
const VISIBLE_LIMIT = 60;

/**
 * Exercise picker dialog of the routine editor: searches the library through
 * `GET /api/training/exercises?search=` (debounced), lists matches with a
 * thumbnail of their first photo, opens the "Jak to zrobić?" help per row and
 * lets the owner add a missing exercise ("Dodaj własne ćwiczenie") or edit an
 * existing one. Emits `picked` with the chosen (or freshly created) exercise.
 */
@Component({
  selector: 'lh-exercise-picker',
  imports: [
    ButtonModule,
    Dialog,
    ExerciseForm,
    ExerciseHelp,
    Icon,
    IconField,
    InputIcon,
    InputTextModule,
  ],
  templateUrl: './exercise-picker.html',
  styleUrl: './exercise-picker.scss',
  encapsulation: ViewEncapsulation.None,
})
export class ExercisePicker {
  private readonly training = inject(TrainingService);

  /** Whether the dialog is shown. */
  readonly open = input(false);

  readonly picked = output<Exercise>();
  readonly closed = output<void>();

  // region state
  protected readonly search = signal('');
  protected readonly mode = signal<PickerMode>({ kind: 'browse' });
  /** The exercise whose help view is open. */
  protected readonly helpFor = signal<Exercise | null>(null);
  /** Thumbnails that failed to load — replaced by the placeholder icon. */
  private readonly brokenThumbnails = signal<ReadonlySet<string>>(new Set());

  /** Idle while the dialog is closed — the host keeps the picker mounted. */
  protected readonly exercises = rxResource<Exercise[], string | undefined>({
    params: () => (this.open() ? this.search().trim() : undefined),
    // An empty query loads at once; typing waits for a pause first. A new
    // query cancels the previous stream, so the debounce is just the timer.
    stream: ({ params }) =>
      timer(params ? SEARCH_DEBOUNCE_MS : 0).pipe(
        switchMap(() => this.training.listExercises(params)),
      ),
    defaultValue: [],
  });

  protected readonly visibleExercises = computed(() =>
    this.exercises.value().slice(0, VISIBLE_LIMIT),
  );

  /** "Pokazano 60 z 102 — zawęź wyszukiwanie.", or null when all fit. */
  protected readonly truncatedNote = computed(() => {
    const total = this.exercises.value().length;
    return total > VISIBLE_LIMIT
      ? `Pokazano ${VISIBLE_LIMIT} z ${total} — zawęź wyszukiwanie.`
      : null;
  });

  protected readonly header = computed(() => {
    const mode = this.mode();
    switch (mode.kind) {
      case 'browse':
        return 'Wybierz ćwiczenie';
      case 'create':
        return 'Własne ćwiczenie';
      case 'edit':
        return 'Edycja ćwiczenia';
    }
  });

  protected readonly editedExercise = computed(() => {
    const mode = this.mode();
    return mode.kind === 'edit' ? mode.exercise : null;
  });
  // endregion

  // region actions
  protected thumbnailOf(exercise: Exercise): string | null {
    const image = exercise.media[0];
    return image && !this.brokenThumbnails().has(image) ? image : null;
  }

  protected onThumbnailError(image: string): void {
    console.warn(`[training] exercise thumbnail failed to load — ${image}`);
    this.brokenThumbnails.update((broken) => new Set([...broken, image]));
  }

  protected pick(exercise: Exercise): void {
    this.picked.emit(exercise);
    this.reset();
  }

  protected showHelp(exercise: Exercise): void {
    this.helpFor.set(exercise);
  }

  protected startCreate(): void {
    this.mode.set({ kind: 'create' });
  }

  protected startEdit(exercise: Exercise): void {
    this.helpFor.set(null);
    this.mode.set({ kind: 'edit', exercise });
  }

  /** A new exercise is picked right away; an edited one goes back to the list. */
  protected onExerciseSaved(exercise: Exercise): void {
    if (this.mode().kind === 'create') {
      this.pick(exercise);
      this.exercises.reload();
      return;
    }
    this.mode.set({ kind: 'browse' });
    this.exercises.reload();
  }

  protected backToBrowse(): void {
    this.mode.set({ kind: 'browse' });
  }

  protected onVisibleChange(visible: boolean): void {
    if (visible) return;
    this.reset();
    this.closed.emit();
  }
  // endregion

  private reset(): void {
    this.mode.set({ kind: 'browse' });
    this.helpFor.set(null);
  }
}
