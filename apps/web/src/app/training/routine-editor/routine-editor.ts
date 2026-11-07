import { HttpContext, httpResource } from '@angular/common/http';
import {
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
  ViewEncapsulation,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
  isExerciseForTrainingType,
  ROUTINE_LIMITS,
  TRAINING_TYPES,
  type Exercise,
  type RoutineItemRequest,
  type RoutineRequest,
  type TrainingType,
} from '@lifehub/domain';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectButtonModule } from 'primeng/selectbutton';
import { ROUTE_RESOURCE } from '../../errors/error.interceptor';
import { apiErrorMessage } from '../../shared/api-error/api-error-message';
import { BackLink } from '../../shared/back-link/back-link';
import { Icon } from '../../shared/icon/icon';
import { ExerciseHelp } from '../exercise-help/exercise-help';
import { ExercisePicker } from '../exercise-picker/exercise-picker';
import { TRAINING_TYPE_LABEL } from '../routine-summary';
import {
  RoutineDto,
  RoutineItemDto,
  TrainingService,
} from '../training.service';

// region model

/** How one set of an item is measured. */
type DoseMode = 'timed' | 'reps';

/**
 * One item row of the editor. Both `durationS` and `reps` are kept so that
 * flipping the mode back and forth does not lose what was typed; only the
 * active one reaches the request.
 */
interface EditorItem {
  /** Local identity for `@for` tracking — stable across reorders. */
  key: number;
  /** Id of an item already saved in the routine; absent for a new one. */
  id?: string;
  exercise: Exercise;
  mode: DoseMode;
  sets: number | null;
  durationS: number | null;
  reps: number | null;
  restS: number | null;
  loadKg: number | null;
}

/** The numeric fields of an item row the inputs edit. */
type ItemNumberField = 'sets' | 'durationS' | 'reps' | 'restS' | 'loadKg';

/** Defaults of a freshly added item, by training type. */
const NEW_ITEM_DEFAULTS: Record<
  TrainingType,
  Pick<EditorItem, 'mode' | 'sets' | 'durationS' | 'reps' | 'restS'>
> = {
  stretching: { mode: 'timed', sets: 1, durationS: 45, reps: 10, restS: 10 },
  strength: { mode: 'reps', sets: 3, durationS: 30, reps: 10, restS: 60 },
  hangboard: { mode: 'timed', sets: 5, durationS: 10, reps: 5, restS: 120 },
};

function inRange(
  value: number | null,
  range: { min: number; max: number },
): boolean {
  return (
    value !== null &&
    Number.isInteger(value) &&
    value >= range.min &&
    value <= range.max
  );
}

// endregion

/**
 * Routine editor (create + edit) — one component, the mode comes from the
 * route (`training/routines/new` vs `training/routines/:id/edit`). Name, type
 * and an ordered list of items: each picks an exercise from the library
 * (`lh-exercise-picker`, which can also add a custom one) and carries the
 * dose of the item model — sets, seconds OR reps per set, rest between sets
 * and an optional load. Items are reordered with up / down buttons. Saving
 * PUTs the whole routine (saved items keep their ids, so past sessions keep
 * matching); deleting asks for confirmation first.
 */
@Component({
  selector: 'lh-routine-editor',
  imports: [
    BackLink,
    ButtonModule,
    ConfirmDialog,
    ExerciseHelp,
    ExercisePicker,
    FormsModule,
    Icon,
    InputNumberModule,
    InputTextModule,
    SelectButtonModule,
  ],
  providers: [ConfirmationService],
  templateUrl: './routine-editor.html',
  styleUrl: './routine-editor.scss',
  encapsulation: ViewEncapsulation.None,
})
export class RoutineEditor {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly training = inject(TrainingService);
  private readonly messages = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);
  private nextKey = 0;
  /** Id of the routine the model was last filled from (edit mode). */
  private populatedFor: string | null = null;

  // region route & loading
  private readonly paramMap = toSignal(this.route.paramMap, {
    initialValue: this.route.snapshot.paramMap,
  });
  /** Edited routine id; `null` when creating. */
  protected readonly routineId = computed(() => this.paramMap().get('id'));
  protected readonly isEdit = computed(() => this.routineId() !== null);

  /** The edited routine (idle when creating). */
  protected readonly routine = httpResource<RoutineDto>(() => {
    const id = this.routineId();
    // The routine is what the page is about: a 404 shows the not-found page.
    return id
      ? {
          url: `/api/training/routines/${id}`,
          context: new HttpContext().set(ROUTE_RESOURCE, true),
        }
      : undefined;
  });
  // endregion

  // region form state
  protected readonly name = signal('');
  protected readonly type = signal<TrainingType>('stretching');
  protected readonly items = signal<EditorItem[]>([]);

  protected readonly pickerOpen = signal(false);
  /** The exercise whose help view is open. */
  protected readonly helpFor = signal<Exercise | null>(null);
  protected readonly saving = signal(false);
  protected readonly deleting = signal(false);
  protected readonly saveError = signal<string | null>(null);
  /** Shown after a failed save attempt, so untouched fields don't shout. */
  protected readonly submitted = signal(false);

  protected readonly typeOptions = TRAINING_TYPES.map((type) => ({
    label: TRAINING_TYPE_LABEL[type],
    value: type,
  }));
  protected readonly modeOptions: { label: string; value: DoseMode }[] = [
    { label: 'Czas', value: 'timed' },
    { label: 'Powtórzenia', value: 'reps' },
  ];
  protected readonly limits = ROUTINE_LIMITS;

  protected readonly nameError = computed(() => {
    const name = this.name().trim();
    if (name === '') return 'Podaj nazwę treningu.';
    return name.length > ROUTINE_LIMITS.nameLength
      ? `Nazwa może mieć najwyżej ${ROUTINE_LIMITS.nameLength} znaków.`
      : null;
  });

  protected readonly itemsError = computed(() => {
    const count = this.items().length;
    if (count === 0) return 'Dodaj co najmniej jedno ćwiczenie.';
    return count > ROUTINE_LIMITS.items
      ? `Trening może mieć najwyżej ${ROUTINE_LIMITS.items} ćwiczeń.`
      : null;
  });

  /** Keys of item rows whose exercise is not offered to the routine's type —
   * e.g. after switching the type. Warned about, never removed silently. */
  protected readonly mismatchedItemKeys = computed(() => {
    const type = this.type();
    return new Set(
      this.items()
        .filter((item) => !isExerciseForTrainingType(item.exercise, type))
        .map((item) => item.key),
    );
  });

  protected readonly typeLabel = computed(
    () => TRAINING_TYPE_LABEL[this.type()],
  );

  /** Keys of item rows with an out-of-range parameter. */
  protected readonly invalidItemKeys = computed(
    () =>
      new Set(
        this.items()
          .filter((item) => !this.itemValid(item))
          .map((item) => item.key),
      ),
  );

  protected readonly canSave = computed(
    () =>
      this.nameError() === null &&
      this.itemsError() === null &&
      this.invalidItemKeys().size === 0 &&
      !this.saving() &&
      (!this.isEdit() || this.routine.hasValue()),
  );

  /** Load is a strength / hangboard parameter; stretching shows it only if set. */
  protected readonly showLoad = computed(
    () =>
      this.type() !== 'stretching' ||
      this.items().some((item) => item.loadKg !== null),
  );
  // endregion

  constructor() {
    // Fill the model from the edited routine once it arrives.
    effect(() => {
      const routine = this.routine.hasValue() ? this.routine.value() : null;
      if (!routine || routine.id === this.populatedFor) return;
      this.populatedFor = routine.id;
      untracked(() => this.populate(routine));
    });
  }

  // region items
  protected addExercise(exercise: Exercise): void {
    this.pickerOpen.set(false);
    const defaults = NEW_ITEM_DEFAULTS[this.type()];
    this.items.update((items) => [
      ...items,
      { key: this.nextKey++, exercise, ...defaults, loadKg: null },
    ]);
  }

  protected removeItem(key: number): void {
    this.items.update((items) => items.filter((item) => item.key !== key));
  }

  /** Swaps the item with its neighbour above (`-1`) or below (`1`). */
  protected moveItem(index: number, direction: -1 | 1): void {
    const target = index + direction;
    this.items.update((items) => {
      if (target < 0 || target >= items.length) return items;
      const reordered = [...items];
      [reordered[index], reordered[target]] = [
        reordered[target],
        reordered[index],
      ];
      return reordered;
    });
  }

  protected setMode(key: number, mode: DoseMode): void {
    this.patchItem(key, { mode });
  }

  protected setNumber(
    key: number,
    field: ItemNumberField,
    value: number | null,
  ): void {
    this.patchItem(key, { [field]: value ?? null });
  }

  protected isInvalid(item: EditorItem): boolean {
    return this.submitted() && this.invalidItemKeys().has(item.key);
  }

  // endregion

  // region save & delete
  protected save(): void {
    this.submitted.set(true);
    if (!this.canSave()) return;
    const request = this.request();
    const id = this.routineId();
    this.saving.set(true);
    this.saveError.set(null);
    const save$ = id
      ? this.training.replaceRoutine(id, request)
      : this.training.createRoutine(request);
    save$.subscribe({
      next: (routine) => {
        this.saving.set(false);
        this.messages.add({
          severity: 'success',
          summary: 'Zapisano',
          detail: id ? 'Zmiany zostały zapisane' : 'Trening został dodany',
          life: 3000,
        });
        void this.router.navigate(['/training/routines', routine.id]);
      },
      error: (error: unknown) => {
        console.warn('[training] saving the routine failed', error);
        this.saving.set(false);
        this.saveError.set(
          apiErrorMessage(error, 'Nie udało się zapisać treningu.'),
        );
      },
    });
  }

  protected confirmDelete(): void {
    const id = this.routineId();
    if (!id) return;
    this.confirmation.confirm({
      header: 'Usunąć trening?',
      message: `Trening „${this.name().trim()}” zniknie z listy razem z przypomnieniami. Odbyte sesje zostaną w historii i dalej liczą się do streaka.`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Usuń',
      rejectLabel: 'Anuluj',
      acceptButtonProps: { severity: 'danger' },
      rejectButtonProps: { severity: 'secondary', text: true },
      accept: () => this.delete(id),
    });
  }

  private delete(id: string): void {
    this.deleting.set(true);
    this.saveError.set(null);
    this.training.deleteRoutine(id).subscribe({
      next: () => {
        this.deleting.set(false);
        this.messages.add({
          severity: 'success',
          summary: 'Usunięto',
          detail: 'Trening został usunięty',
          life: 3000,
        });
        void this.router.navigate(['/training/routines']);
      },
      error: (error: unknown) => {
        console.warn('[training] deleting the routine failed', error);
        this.deleting.set(false);
        this.saveError.set(
          apiErrorMessage(error, 'Nie udało się usunąć treningu.'),
        );
      },
    });
  }
  // endregion

  // region helpers
  private request(): RoutineRequest {
    return {
      name: this.name().trim(),
      type: this.type(),
      items: this.items().map((item): RoutineItemRequest => ({
        ...(item.id ? { id: item.id } : {}),
        exerciseId: item.exercise.id,
        sets: item.sets ?? 0,
        durationS: item.mode === 'timed' ? item.durationS : null,
        reps: item.mode === 'reps' ? item.reps : null,
        restS: item.restS ?? 0,
        loadKg: item.loadKg,
      })),
    };
  }

  private itemValid(item: EditorItem): boolean {
    const dose =
      item.mode === 'timed'
        ? inRange(item.durationS, ROUTINE_LIMITS.durationS)
        : inRange(item.reps, ROUTINE_LIMITS.reps);
    const load =
      item.loadKg === null ||
      (item.loadKg >= ROUTINE_LIMITS.loadKg.min &&
        item.loadKg <= ROUTINE_LIMITS.loadKg.max);
    return (
      dose &&
      load &&
      inRange(item.sets, ROUTINE_LIMITS.sets) &&
      inRange(item.restS, ROUTINE_LIMITS.restS)
    );
  }

  private patchItem(key: number, change: Partial<EditorItem>): void {
    this.items.update((items) =>
      items.map((item) => (item.key === key ? { ...item, ...change } : item)),
    );
  }

  private populate(routine: RoutineDto): void {
    this.name.set(routine.name);
    this.type.set(routine.type);
    const defaults = NEW_ITEM_DEFAULTS[routine.type];
    this.items.set(
      routine.items.map((item: RoutineItemDto) => ({
        key: this.nextKey++,
        id: item.id,
        exercise: item.exercise,
        mode: item.durationS !== null ? 'timed' : 'reps',
        sets: item.sets,
        durationS: item.durationS ?? defaults.durationS,
        reps: item.reps ?? defaults.reps,
        restS: item.restS,
        loadKg: item.loadKg,
      })),
    );
  }
  // endregion
}
