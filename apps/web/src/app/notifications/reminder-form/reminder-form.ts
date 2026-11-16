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
  NOTIFICATION_TIMES,
  type Rhythm,
  type RoutineNotificationRuleRequest,
  type RoutineNotificationRuleView,
} from '@lifehub/domain';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { SelectButtonModule } from 'primeng/selectbutton';
import { apiErrorMessage } from '../../shared/api-error/api-error-message';
import type { RoutineDto } from '../../training/training.service';
import { NotificationsService } from '../notifications.service';
import { ALL_WEEKDAYS, WEEKDAY_SHORT_LABELS } from '../reminder-labels';

/** A morning default — the reason reminders exist (ticket 006). */
const DEFAULT_TIME = '08:00';

/** Form model of one routine reminder rule. */
interface ReminderFormModel {
  routineId: string | null;
  weekdays: number[];
  time: string;
}

/**
 * The weekdays the form edits for a stored Rytm. This interim form (until the
 * shared one of #119) edits weekdays only: a month-days Rytm starts empty and
 * must be re-picked as weekdays to be saved.
 */
function weekdaysOfRhythm(rhythm: Rhythm): number[] {
  switch (rhythm.type) {
    case 'daily':
      return [...ALL_WEEKDAYS];
    case 'weekdays':
      return [...rhythm.weekdays];
    case 'monthDays':
      return [];
  }
}

/**
 * Add / edit form of a routine reminder (#20, #118): which routine, on which
 * weekdays, at which time (15-minute steps, Polish time). Saves through
 * `NotificationsService` and shows API rejections inline; the host closes it
 * on `saved` / `cancelled`.
 */
@Component({
  selector: 'lh-reminder-form',
  imports: [FormField, ButtonModule, SelectModule, SelectButtonModule],
  templateUrl: './reminder-form.html',
  styleUrl: './reminder-form.scss',
  encapsulation: ViewEncapsulation.None,
})
export class ReminderForm {
  private readonly api = inject(NotificationsService);

  readonly routines = input.required<RoutineDto[]>();
  /** The rule being edited, or `null` to add a new one. */
  readonly rule = input<RoutineNotificationRuleView | null>(null);

  readonly saved = output<void>();
  readonly cancelled = output<void>();

  // region state
  protected readonly weekdayOptions = WEEKDAY_SHORT_LABELS.map(
    (label, weekday) => ({ label, value: weekday }),
  );
  protected readonly timeOptions = NOTIFICATION_TIMES.map((time) => ({
    label: time,
    value: time,
  }));

  /** Reset from the inputs, so the form follows the rule it edits. */
  private readonly model = linkedSignal<ReminderFormModel>(() => {
    const rule = this.rule();
    return rule
      ? {
          routineId: rule.routineId,
          weekdays: weekdaysOfRhythm(rule.rhythm),
          time: rule.time,
        }
      : {
          routineId: null,
          weekdays: [...ALL_WEEKDAYS],
          time: DEFAULT_TIME,
        };
  });

  protected readonly reminderForm = form(this.model, (path) => {
    validate(path.routineId, ({ value }) =>
      value() ? undefined : { kind: 'required', message: 'Wybierz rutynę.' },
    );
    validate(path.weekdays, ({ value }) =>
      value().length
        ? undefined
        : { kind: 'required', message: 'Wybierz co najmniej jeden dzień.' },
    );
  });

  protected readonly saving = signal(false);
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
    const { routineId, weekdays, time } = this.model();
    const request: RoutineNotificationRuleRequest = {
      kind: 'routine',
      routineId: routineId as string,
      rhythm: {
        type: 'weekdays',
        weekdays: [...weekdays].sort((left, right) => left - right),
      },
      time,
      enabled: this.rule()?.enabled ?? true,
    };
    const rule = this.rule();
    const save$ = rule
      ? this.api.updateRule(rule.id, {
          routineId: request.routineId,
          rhythm: request.rhythm,
          time: request.time,
          enabled: request.enabled,
        })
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

  protected cancel(): void {
    this.cancelled.emit();
  }
  // endregion
}
