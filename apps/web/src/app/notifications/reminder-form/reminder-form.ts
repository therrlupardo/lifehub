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
  EVERY_DAY_MASK,
  maskOfWeekdays,
  type ReminderRuleRequest,
  type ReminderRuleView,
  weekdaysOfMask,
} from '@lifehub/domain';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { SelectButtonModule } from 'primeng/selectbutton';
import { apiErrorMessage } from '../../goals/goal-details/api-error-message';
import type { RoutineDto } from '../../training/training.service';
import { NotificationsService } from '../notifications.service';
import { formatReminderHour, WEEKDAY_SHORT_LABELS } from '../reminder-labels';

/** A morning default — the reason reminders exist (ticket 006). */
const DEFAULT_HOUR = 8;

/** Form model of one reminder rule. */
interface ReminderFormModel {
  routineId: string | null;
  weekdays: number[];
  hour: number;
}

/**
 * Add / edit form of a reminder rule (#20): which routine, on which weekdays,
 * at which full hour (Polish time). Saves through `NotificationsService` and
 * shows API rejections inline; the host closes it on `saved` / `cancelled`.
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
  readonly rule = input<ReminderRuleView | null>(null);

  readonly saved = output<void>();
  readonly cancelled = output<void>();

  // region state
  protected readonly weekdayOptions = WEEKDAY_SHORT_LABELS.map(
    (label, weekday) => ({ label, value: weekday }),
  );
  protected readonly hourOptions = Array.from({ length: 24 }, (_, hour) => ({
    label: formatReminderHour(hour),
    value: hour,
  }));

  /** Reset from the inputs, so the form follows the rule it edits. */
  private readonly model = linkedSignal<ReminderFormModel>(() => {
    const rule = this.rule();
    return rule
      ? {
          routineId: rule.routineId,
          weekdays: weekdaysOfMask(rule.daysOfWeek),
          hour: rule.hour,
        }
      : {
          routineId: null,
          weekdays: weekdaysOfMask(EVERY_DAY_MASK),
          hour: DEFAULT_HOUR,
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
    const { routineId, weekdays, hour } = this.model();
    const request: ReminderRuleRequest = {
      routineId: routineId as string,
      daysOfWeek: maskOfWeekdays(weekdays),
      hour,
      enabled: this.rule()?.enabled ?? true,
    };
    const rule = this.rule();
    const save$ = rule
      ? this.api.updateReminder(rule.id, request)
      : this.api.createReminder(request);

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
