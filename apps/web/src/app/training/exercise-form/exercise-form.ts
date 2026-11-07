import {
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { form, FormField, validate } from '@angular/forms/signals';
import {
  isHttpUrl,
  ROUTINE_LIMITS,
  type Exercise,
  type ExerciseRequest,
} from '@lifehub/domain';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { apiErrorMessage } from '../../goals/goal-details/api-error-message';
import { TrainingService } from '../training.service';

/** Form model of one exercise. */
interface ExerciseFormModel {
  name: string;
  description: string;
  helpUrl: string;
}

/**
 * Add / edit form of an exercise: name, optional step-by-step description
 * (one step per line, like the library) and an optional link to a page that
 * explains it. Creates a custom exercise when `exercise` is `null`, else
 * PATCHes it; shows API rejections inline; the host closes it on `saved` /
 * `cancelled`.
 */
@Component({
  selector: 'lh-exercise-form',
  imports: [FormField, ButtonModule, InputTextModule, TextareaModule],
  templateUrl: './exercise-form.html',
  styleUrl: './exercise-form.scss',
  encapsulation: ViewEncapsulation.None,
})
export class ExerciseForm {
  private readonly training = inject(TrainingService);

  /** The exercise being edited, or `null` to add a new one. */
  readonly exercise = input<Exercise | null>(null);
  /** Prefilled name of a new exercise (e.g. the picker's search text). */
  readonly initialName = input('');

  readonly saved = output<Exercise>();
  readonly cancelled = output<void>();

  // region state
  /** Reset from the inputs, so the form follows the exercise it edits. */
  private readonly model = linkedSignal<ExerciseFormModel>(() => {
    const exercise = this.exercise();
    return exercise
      ? {
          name: exercise.name,
          description: exercise.description,
          helpUrl: exercise.helpUrl ?? '',
        }
      : { name: this.initialName().trim(), description: '', helpUrl: '' };
  });

  protected readonly exerciseForm = form(this.model, (path) => {
    validate(path.name, ({ value }) => {
      const name = value().trim();
      if (name === '')
        return { kind: 'required', message: 'Podaj nazwę ćwiczenia.' };
      return name.length > ROUTINE_LIMITS.nameLength
        ? {
            kind: 'maxLength',
            message: `Nazwa może mieć najwyżej ${ROUTINE_LIMITS.nameLength} znaków.`,
          }
        : undefined;
    });
    validate(path.helpUrl, ({ value }) => {
      const url = value().trim();
      return url === '' || isHttpUrl(url)
        ? undefined
        : {
            kind: 'url',
            message: 'Podaj pełny adres zaczynający się od https://',
          };
    });
  });

  protected readonly saving = signal(false);
  protected readonly apiError = signal<string | null>(null);
  protected readonly editing = computed(() => this.exercise() !== null);
  // endregion

  // region actions
  protected submit(event: Event): void {
    event.preventDefault();
    if (this.saving()) return;
    const state = this.exerciseForm();
    if (state.invalid()) {
      state.markAsTouched();
      return;
    }
    const { name, description, helpUrl } = this.model();
    const request: ExerciseRequest = {
      name: name.trim(),
      description: description.trim(),
      helpUrl: helpUrl.trim() === '' ? null : helpUrl.trim(),
    };
    const exercise = this.exercise();
    const save$ = exercise
      ? this.training.updateExercise(exercise.id, request)
      : this.training.createExercise(request);

    this.saving.set(true);
    this.apiError.set(null);
    save$.subscribe({
      next: (savedExercise) => {
        this.saving.set(false);
        this.saved.emit(savedExercise);
      },
      error: (error: unknown) => {
        console.warn('[training] saving the exercise failed', error);
        this.saving.set(false);
        this.apiError.set(
          apiErrorMessage(
            error,
            'Nie udało się zapisać ćwiczenia. Spróbuj ponownie.',
          ),
        );
      },
    });
  }

  protected cancel(): void {
    this.cancelled.emit();
  }
  // endregion
}
