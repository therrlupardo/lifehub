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
  BODY_PARTS,
  isHttpUrl,
  ROUTINE_LIMITS,
  TRAINING_TYPES,
  type BodyPart,
  type Exercise,
  type ExerciseRequest,
  type TrainingType,
} from '@lifehub/domain';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { apiErrorMessage } from '../../shared/api-error/api-error-message';
import {
  FilterChips,
  type FilterChipOption,
} from '../../shared/filter-chips/filter-chips';
import { TRAINING_TYPE_LABEL } from '../routine-summary';
import { TrainingService } from '../training.service';

/** Form model of one exercise. */
interface ExerciseFormModel {
  name: string;
  description: string;
  helpUrl: string;
  trainingTypes: readonly TrainingType[];
  bodyParts: readonly BodyPart[];
}

/**
 * Add / edit form of an exercise: name, the routine types it is offered to
 * (at least one), optional body parts, step-by-step description (one step per
 * line, like the library) and an optional link to a page that explains it.
 * Creates a custom exercise when `exercise` is `null` (pre-set from the
 * `initial…` inputs), else PATCHes it; shows API rejections inline; the host
 * closes it on `saved` / `cancelled`.
 */
@Component({
  selector: 'lh-exercise-form',
  imports: [
    FilterChips,
    FormField,
    ButtonModule,
    InputTextModule,
    TextareaModule,
  ],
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
  /** Pre-set routine type of a new exercise (the edited routine's type). */
  readonly initialTrainingType = input<TrainingType | null>(null);
  /** Pre-set body parts of a new exercise (the picker's body-part filter). */
  readonly initialBodyParts = input<readonly BodyPart[]>([]);

  readonly saved = output<Exercise>();
  readonly cancelled = output<void>();

  protected readonly trainingTypeOptions: readonly FilterChipOption<TrainingType>[] =
    TRAINING_TYPES.map((type) => ({
      value: type,
      label: TRAINING_TYPE_LABEL[type],
    }));
  protected readonly bodyPartOptions: readonly FilterChipOption<BodyPart>[] =
    BODY_PARTS.map((part) => ({ value: part.key, label: part.label }));

  // region state
  /** Reset from the inputs, so the form follows the exercise it edits. */
  private readonly model = linkedSignal<ExerciseFormModel>(() => {
    const exercise = this.exercise();
    if (exercise) {
      return {
        name: exercise.name,
        description: exercise.description,
        helpUrl: exercise.helpUrl ?? '',
        trainingTypes: exercise.trainingTypes,
        bodyParts: exercise.bodyParts,
      };
    }
    const initialType = this.initialTrainingType();
    return {
      name: this.initialName().trim(),
      description: '',
      helpUrl: '',
      trainingTypes: initialType ? [initialType] : [],
      bodyParts: this.initialBodyParts(),
    };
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
    validate(path.trainingTypes, ({ value }) =>
      value().length === 0
        ? {
            kind: 'required',
            message: 'Wybierz co najmniej jeden rodzaj treningu.',
          }
        : undefined,
    );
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

  protected readonly trainingTypes = computed(() => this.model().trainingTypes);
  protected readonly bodyParts = computed(() => this.model().bodyParts);
  protected readonly saving = signal(false);
  protected readonly apiError = signal<string | null>(null);
  protected readonly editing = computed(() => this.exercise() !== null);
  // endregion

  // region actions
  protected setTrainingTypes(trainingTypes: readonly TrainingType[]): void {
    this.model.update((model) => ({ ...model, trainingTypes }));
    this.exerciseForm.trainingTypes().markAsTouched();
  }

  protected setBodyParts(bodyParts: readonly BodyPart[]): void {
    this.model.update((model) => ({ ...model, bodyParts }));
  }

  protected submit(event: Event): void {
    event.preventDefault();
    if (this.saving()) return;
    const state = this.exerciseForm();
    if (state.invalid()) {
      state.markAsTouched();
      return;
    }
    const { name, description, helpUrl, trainingTypes, bodyParts } =
      this.model();
    const request: ExerciseRequest = {
      name: name.trim(),
      description: description.trim(),
      helpUrl: helpUrl.trim() === '' ? null : helpUrl.trim(),
      trainingTypes: [...trainingTypes],
      bodyParts: [...bodyParts],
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
