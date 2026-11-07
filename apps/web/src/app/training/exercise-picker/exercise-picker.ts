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
import {
  BODY_PARTS,
  type BodyPart,
  type Exercise,
  type TrainingType,
} from '@lifehub/domain';
import { ButtonModule } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { IconField } from 'primeng/iconfield';
import { InputIcon } from 'primeng/inputicon';
import { InputTextModule } from 'primeng/inputtext';
import { switchMap, timer } from 'rxjs';
import {
  FilterChips,
  type FilterChipOption,
} from '../../shared/filter-chips/filter-chips';
import { Icon } from '../../shared/icon/icon';
import { ExerciseForm } from '../exercise-form/exercise-form';
import { ExerciseHelp } from '../exercise-help/exercise-help';
import { TrainingService, type ExerciseListFilter } from '../training.service';

/** What the picker dialog shows: the searchable library or the exercise form. */
type PickerMode =
  | { kind: 'browse' }
  | { kind: 'create' }
  | { kind: 'edit'; exercise: Exercise };

/** Pause after the last keystroke before the library is searched. */
const SEARCH_DEBOUNCE_MS = 250;

/** Rows rendered at once — the library has ~150 entries, a phone needs fewer. */
const VISIBLE_LIMIT = 60;

/**
 * Exercise picker dialog of the routine editor: lists the library exercises of
 * the routine's `type` through `GET /api/training/exercises?type=` — narrowed
 * by a body-part chip ("Wszystkie" or one part) and a debounced name search —
 * opens the "Jak to zrobić?" help per row and lets the owner add a missing
 * exercise ("Dodaj własne ćwiczenie", pre-set to the routine type) or edit an
 * existing one. Emits `picked` with the chosen (or freshly created) exercise.
 */
@Component({
  selector: 'lh-exercise-picker',
  imports: [
    ButtonModule,
    Dialog,
    ExerciseForm,
    ExerciseHelp,
    FilterChips,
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
  /** Type of the routine being edited — only its exercises are offered. */
  readonly type = input.required<TrainingType>();

  readonly picked = output<Exercise>();
  readonly closed = output<void>();

  protected readonly bodyPartOptions: readonly FilterChipOption<BodyPart>[] =
    BODY_PARTS.map((part) => ({ value: part.key, label: part.label }));

  // region state
  protected readonly search = signal('');
  /** The chosen body-part chip; empty = "Wszystkie". */
  protected readonly bodyParts = signal<readonly BodyPart[]>([]);
  protected readonly mode = signal<PickerMode>({ kind: 'browse' });
  /** The exercise whose help view is open. */
  protected readonly helpFor = signal<Exercise | null>(null);

  /** Idle while the dialog is closed — the host keeps the picker mounted. */
  protected readonly exercises = rxResource<
    Exercise[],
    ExerciseListFilter | undefined
  >({
    params: () =>
      this.open()
        ? {
            search: this.search().trim(),
            bodyPart: this.bodyParts()[0] ?? null,
            type: this.type(),
          }
        : undefined,
    // Typing waits for a pause first; a chip or an empty query loads at once.
    // A new query cancels the previous stream, so the debounce is the timer.
    stream: ({ params }) =>
      timer(params.search ? SEARCH_DEBOUNCE_MS : 0).pipe(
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
