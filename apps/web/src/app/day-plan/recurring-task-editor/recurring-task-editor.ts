import { httpResource } from '@angular/common/http';
import {
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { form, FormField, maxLength, validate } from '@angular/forms/signals';
import { ActivatedRoute, Router } from '@angular/router';
import {
  isValidRhythm,
  TASK_NOTE_MAX_LENGTH,
  TASK_TITLE_MAX_LENGTH,
  type RecurringTaskRequest,
  type RecurringTaskView,
  type Rhythm,
} from '@lifehub/domain';
import { ConfirmationService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmPopup } from 'primeng/confirmpopup';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { map, type Observable } from 'rxjs';
import { apiErrorMessage } from '../../shared/api-error/api-error-message';
import { BackLink } from '../../shared/back-link/back-link';
import { RhythmEditor } from '../../shared/rhythm-editor/rhythm-editor';
import { RhythmLabelPipe } from '../../shared/rhythm-label/rhythm-label.pipe';
import type { RoutineDto } from '../../training/training.service';
import { DayPlanService } from '../day-plan.service';

const RECURRING_PATH = '/day-plan/recurring';

// region model

interface RecurringTaskFormModel {
  title: string;
  note: string;
  rhythm: Rhythm;
  /** The routine of the Odwołanie; `null` = no Odwołanie. */
  routineId: string | null;
}

function newModel(): RecurringTaskFormModel {
  return { title: '', note: '', rhythm: { type: 'daily' }, routineId: null };
}

function modelOf(template: RecurringTaskView): RecurringTaskFormModel {
  return {
    title: template.title,
    note: template.note ?? '',
    rhythm: template.rhythm,
    routineId: template.ref?.kind === 'routine' ? template.ref.id : null,
  };
}

// endregion

/**
 * Add / edit screen of a Zadanie cykliczne (`/day-plan/recurring/new`,
 * `/day-plan/recurring/:id/edit`, #124): title, note, Rytm (the shared
 * `lh-rhythm-editor`) and an optional Odwołanie to a routine (#125) — the
 * occurrences then tick themselves once the routine is done that day. Laid
 * out like the Przypomnienie form: fields, then a sticky footer with "Usuń"
 * when editing. The API has no single-template read, so editing picks the
 * template out of the list.
 */
@Component({
  selector: 'lh-recurring-task-editor',
  imports: [
    BackLink,
    ButtonModule,
    ConfirmPopup,
    FormField,
    InputTextModule,
    RhythmEditor,
    RhythmLabelPipe,
    SelectModule,
    TextareaModule,
  ],
  providers: [ConfirmationService],
  templateUrl: './recurring-task-editor.html',
  styleUrl: './recurring-task-editor.scss',
  encapsulation: ViewEncapsulation.None,
})
export class RecurringTaskEditor {
  private readonly api = inject(DayPlanService);
  private readonly confirmation = inject(ConfirmationService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  // region loading

  protected readonly recurringPath = RECURRING_PATH;

  /** Id of the edited template; `null` on `/new`. */
  protected readonly templateId = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('id'))),
    { initialValue: this.route.snapshot.paramMap.get('id') },
  );

  protected readonly routines = httpResource<RoutineDto[]>(
    () => '/api/training/routines',
    { defaultValue: [] },
  );
  private readonly templates = rxResource({
    params: () => this.templateId() ?? undefined,
    stream: () => this.api.recurringTasks(),
  });

  protected readonly template = computed(() => {
    const id = this.templateId();
    if (!id || !this.templates.hasValue()) return null;
    return this.templates.value().find((each) => each.id === id) ?? null;
  });

  protected readonly loading = computed(
    () =>
      (this.routines.isLoading() && !this.routines.value().length) ||
      (this.templateId() !== null && !this.templates.hasValue()),
  );
  protected readonly loadFailed = computed(
    () => !!this.routines.error() || !!this.templates.error(),
  );
  /** Editing an id that is not (or no longer) among the templates. */
  protected readonly missing = computed(
    () =>
      this.templateId() !== null &&
      this.templates.hasValue() &&
      !this.template(),
  );

  // endregion

  // region form

  /** Reset from the loaded template, so the form follows what it edits. */
  private readonly model = linkedSignal<RecurringTaskFormModel>(() => {
    const template = this.template();
    return template ? modelOf(template) : newModel();
  });

  protected readonly taskForm = form(this.model, (path) => {
    validate(path.title, ({ value }) =>
      value().trim()
        ? undefined
        : { kind: 'required', message: 'Wpisz nazwę zadania.' },
    );
    maxLength(path.title, TASK_TITLE_MAX_LENGTH, {
      message: `Nazwa może mieć najwyżej ${TASK_TITLE_MAX_LENGTH} znaków.`,
    });
    maxLength(path.note, TASK_NOTE_MAX_LENGTH, {
      message: `Notatka może mieć najwyżej ${TASK_NOTE_MAX_LENGTH} znaków.`,
    });
    validate(path.rhythm, ({ value }) =>
      isValidRhythm(value())
        ? undefined
        : { kind: 'required', message: 'Wybierz co najmniej jeden dzień.' },
    );
  });

  protected readonly rhythmIsValid = computed(() =>
    isValidRhythm(this.model().rhythm),
  );
  protected readonly editing = computed(() => this.templateId() !== null);

  protected readonly saving = signal(false);
  protected readonly deleting = signal(false);
  protected readonly apiError = signal<string | null>(null);

  // endregion

  // region actions

  protected submit(event: Event): void {
    event.preventDefault();
    if (this.saving()) return;
    const state = this.taskForm();
    if (state.invalid()) {
      state.markAsTouched();
      return;
    }
    const template = this.template();
    const request = this.request();
    const save$: Observable<unknown> = template
      ? this.api.updateRecurringTask(template.id, request)
      : this.api.createRecurringTask(request);

    this.saving.set(true);
    this.apiError.set(null);
    save$.subscribe({
      next: () => {
        this.saving.set(false);
        this.back();
      },
      error: (error: unknown) => {
        console.warn('[day-plan] saving the recurring task failed', error);
        this.saving.set(false);
        this.apiError.set(
          apiErrorMessage(
            error,
            'Nie udało się zapisać zadania cyklicznego. Spróbuj ponownie.',
          ),
        );
      },
    });
  }

  protected confirmDelete(event: Event): void {
    const template = this.template();
    if (!template || this.deleting()) return;
    this.confirmation.confirm({
      target: event.currentTarget as EventTarget,
      message:
        'Usunąć to zadanie cykliczne? Zadania już dodane do planów zostaną.',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Usuń',
      rejectLabel: 'Anuluj',
      acceptButtonProps: { severity: 'danger' },
      rejectButtonProps: { severity: 'secondary', text: true },
      accept: () => this.delete(template),
    });
  }

  protected reload(): void {
    this.routines.reload();
    this.templates.reload();
  }

  protected back(): void {
    void this.router.navigateByUrl(RECURRING_PATH);
  }

  private delete(template: RecurringTaskView): void {
    this.deleting.set(true);
    this.apiError.set(null);
    this.api.removeRecurringTask(template.id).subscribe({
      next: () => {
        this.deleting.set(false);
        this.back();
      },
      error: (error: unknown) => {
        console.warn('[day-plan] deleting the recurring task failed', error);
        this.deleting.set(false);
        this.apiError.set(
          apiErrorMessage(
            error,
            'Nie udało się usunąć zadania cyklicznego. Spróbuj ponownie.',
          ),
        );
      },
    });
  }

  /** The create body; as a PATCH it replaces every field the form edits. */
  private request(): RecurringTaskRequest &
    Required<Pick<RecurringTaskRequest, 'note' | 'ref'>> {
    const { title, note, rhythm, routineId } = this.model();
    return {
      title: title.trim(),
      note: note.trim() || null,
      rhythm,
      ref: routineId ? { kind: 'routine', id: routineId } : null,
    };
  }

  // endregion
}
