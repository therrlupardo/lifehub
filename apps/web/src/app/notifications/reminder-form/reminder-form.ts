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
import { applyWhen, form, FormField, validate } from '@angular/forms/signals';
import {
  formatRoutineSummary,
  isValidRhythm,
  NOTIFICATION_TIMES,
  routineSummary,
  type NotificationKind,
  type NotificationRuleRequest,
  type NotificationRuleView,
  type Rhythm,
  type UpdateNotificationRuleRequest,
} from '@lifehub/domain';
import { ConfirmationService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmPopup } from 'primeng/confirmpopup';
import { SelectModule } from 'primeng/select';
import { Observable } from 'rxjs';
import { apiErrorMessage } from '../../shared/api-error/api-error-message';
import { RhythmEditor } from '../../shared/rhythm-editor/rhythm-editor';
import { RhythmLabelPipe } from '../../shared/rhythm-label/rhythm-label.pipe';
import type { RoutineDto } from '../../training/training.service';
import { NotificationsService } from '../notifications.service';

// region model

/**
 * Every kind's fields side by side in one signal-form model; only the edited
 * kind's fields are validated and reach the request. A new kind (`custom` in
 * #120, the Plan dnia ones in #126) adds its fields here, a `@case` in the
 * template and a branch in the `switch`es below — the timing part (hour,
 * minute, Rytm), the preview frame and the footer stay as they are.
 */
interface ReminderFormModel {
  hour: string;
  minute: string;
  rhythm: Rhythm;
  /** `routine`: the routine the reminder starts. */
  routineId: string | null;
}

/** What the notification preview shows. */
interface ReminderPreview {
  title: string;
  body: string;
  /** Where a tap leads. */
  opens: string;
}

/** A morning default — the reason reminders exist (ticket 006). */
const DEFAULT_TIME = '08:00';

/** Hours and quarter-hour minutes of the 15-minute grid. */
const HOURS = [...new Set(NOTIFICATION_TIMES.map((time) => time.slice(0, 2)))];
const MINUTES = [...new Set(NOTIFICATION_TIMES.map((time) => time.slice(3)))];

function splitTime(time: string): Pick<ReminderFormModel, 'hour' | 'minute'> {
  const [hour, minute] = time.split(':');
  return { hour, minute };
}

function newRuleModel(): ReminderFormModel {
  return {
    ...splitTime(DEFAULT_TIME),
    rhythm: { type: 'daily' },
    routineId: null,
  };
}

function modelOfRule(rule: NotificationRuleView): ReminderFormModel {
  const timing = { ...splitTime(rule.time), rhythm: rule.rhythm };
  switch (rule.kind) {
    case 'routine':
      return { ...newRuleModel(), ...timing, routineId: rule.routineId };
  }
}

// endregion

/**
 * The one add / edit form of a Przypomnienie (#107 variant C, #119), shared
 * by every kind: hour + minutes on the 15-minute grid, Rytm, the kind's own
 * fields (`routine` → which routine), a preview of the push and a sticky
 * footer with "Usuń" when editing. Saves and deletes through
 * `NotificationsService`, shows API rejections inline; the host leaves on
 * `saved` / `deleted` / `cancelled`.
 */
@Component({
  selector: 'lh-reminder-form',
  imports: [
    FormField,
    ButtonModule,
    ConfirmPopup,
    SelectModule,
    RhythmEditor,
    RhythmLabelPipe,
  ],
  providers: [ConfirmationService],
  templateUrl: './reminder-form.html',
  styleUrl: './reminder-form.scss',
  encapsulation: ViewEncapsulation.None,
})
export class ReminderForm {
  private readonly api = inject(NotificationsService);
  private readonly confirmation = inject(ConfirmationService);

  readonly kind = input.required<NotificationKind>();
  /** The rule being edited, or `null` to add a new one of `kind`. */
  readonly rule = input<NotificationRuleView | null>(null);
  /** `routine` kind: the routines to pick from. */
  readonly routines = input<RoutineDto[]>([]);

  readonly saved = output<void>();
  readonly deleted = output<void>();
  readonly cancelled = output<void>();

  // region state
  protected readonly hourOptions = HOURS;
  protected readonly minuteOptions = MINUTES;

  /** Reset from the inputs, so the form follows the rule it edits. */
  private readonly model = linkedSignal<ReminderFormModel>(() => {
    const rule = this.rule();
    return rule ? modelOfRule(rule) : this.newRuleModelOfKind();
  });

  protected readonly reminderForm = form(this.model, (path) => {
    validate(path.rhythm, ({ value }) =>
      isValidRhythm(value())
        ? undefined
        : { kind: 'required', message: 'Wybierz co najmniej jeden dzień.' },
    );
    applyWhen(
      path,
      () => this.kind() === 'routine',
      (routinePath) => {
        validate(routinePath.routineId, ({ value }) =>
          value()
            ? undefined
            : { kind: 'required', message: 'Wybierz rutynę.' },
        );
      },
    );
  });

  protected readonly time = computed(() => {
    const { hour, minute } = this.model();
    return `${hour}:${minute}`;
  });
  protected readonly rhythmIsValid = computed(() =>
    isValidRhythm(this.model().rhythm),
  );

  protected readonly preview = computed<ReminderPreview>(() => {
    switch (this.kind()) {
      case 'routine':
        return this.routinePreview();
    }
  });

  protected readonly saving = signal(false);
  protected readonly deleting = signal(false);
  protected readonly apiError = signal<string | null>(null);
  protected readonly editing = computed(() => this.rule() !== null);
  // endregion

  // region actions
  protected submit(event: Event): void {
    event.preventDefault();
    if (this.saving()) return;
    const state = this.reminderForm();
    if (state.invalid()) {
      state.markAsTouched();
      return;
    }
    const rule = this.rule();
    const request = this.request();
    const save$: Observable<unknown> = rule
      ? this.api.updateRule(rule.id, this.changes(request))
      : this.api.createRule(request);

    this.saving.set(true);
    this.apiError.set(null);
    save$.subscribe({
      next: () => {
        this.saving.set(false);
        this.saved.emit();
      },
      error: (error: unknown) => {
        console.warn('[reminders] saving the reminder failed', error);
        this.saving.set(false);
        this.apiError.set(
          apiErrorMessage(
            error,
            'Nie udało się zapisać przypomnienia. Spróbuj ponownie.',
          ),
        );
      },
    });
  }

  protected confirmDelete(event: Event): void {
    const rule = this.rule();
    if (!rule || this.deleting()) return;
    this.confirmation.confirm({
      target: event.currentTarget as EventTarget,
      message: 'Usunąć to przypomnienie?',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Usuń',
      rejectLabel: 'Anuluj',
      acceptButtonProps: { severity: 'danger' },
      rejectButtonProps: { severity: 'secondary', text: true },
      accept: () => this.delete(rule),
    });
  }

  protected cancel(): void {
    this.cancelled.emit();
  }
  // endregion

  // region kinds
  /** A new rule starts on the first option of the kind's own fields. */
  private newRuleModelOfKind(): ReminderFormModel {
    const model = newRuleModel();
    switch (this.kind()) {
      case 'routine':
        return { ...model, routineId: this.routines()[0]?.id ?? null };
    }
  }

  private routinePreview(): ReminderPreview {
    const routineId = this.model().routineId;
    const routine = this.routines().find(({ id }) => id === routineId);
    return routine
      ? {
          title: routine.name,
          body: formatRoutineSummary(routineSummary(routine.items)),
          opens: 'Start rutyny',
        }
      : {
          title: 'Rutyna',
          body: 'Wybierz rutynę, by zobaczyć treść.',
          opens: 'Start rutyny',
        };
  }

  /** The create body of the edited kind — only that kind's fields. */
  private request(): NotificationRuleRequest {
    const { rhythm, routineId } = this.model();
    const timing = {
      rhythm,
      time: this.time(),
      enabled: this.rule()?.enabled ?? true,
    };
    switch (this.kind()) {
      case 'routine':
        return { kind: 'routine', ...timing, routineId: routineId as string };
    }
  }

  /** The PATCH body — the create body without the kind, which never changes. */
  private changes(
    request: NotificationRuleRequest,
  ): UpdateNotificationRuleRequest {
    switch (request.kind) {
      case 'routine': {
        const { rhythm, time, enabled, routineId } = request;
        return { rhythm, time, enabled, routineId };
      }
    }
  }
  // endregion

  private delete(rule: NotificationRuleView): void {
    this.deleting.set(true);
    this.apiError.set(null);
    this.api.removeRule(rule.id).subscribe({
      next: () => {
        this.deleting.set(false);
        this.deleted.emit();
      },
      error: (error: unknown) => {
        console.warn('[reminders] deleting the reminder failed', error);
        this.deleting.set(false);
        this.apiError.set(
          apiErrorMessage(
            error,
            'Nie udało się usunąć przypomnienia. Spróbuj ponownie.',
          ),
        );
      },
    });
  }
}
