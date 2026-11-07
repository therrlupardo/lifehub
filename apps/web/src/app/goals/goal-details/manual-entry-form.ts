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
import { form, FormField, maxLength, validate } from '@angular/forms/signals';
import type { ManualEntryRequest, ManualEntryView } from '@lifehub/domain';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { InputNumberModule } from 'primeng/inputnumber';
import { TextareaModule } from 'primeng/textarea';
import { GoalsService } from '../goals.service';
import { apiErrorMessage } from '../../shared/api-error/api-error-message';
import { localNoonIso, polishDayAsLocalDate } from './goal-dates';

const NOTE_MAX_LENGTH = 500;

/** Form model of one manual entry. `value` is `null` while the field is blank. */
interface ManualEntryModel {
  eventDate: Date;
  value: number | null;
  note: string;
}

/**
 * Add / edit form of a goal's manual entry (#48): a date restricted to the
 * goal year, a non-zero value (negatives allowed — they correct earlier
 * entries) and an optional note. Saves through `GoalsService` itself and shows
 * API rejections inline; the host closes it on `saved` / `cancelled`.
 */
@Component({
  selector: 'lh-manual-entry-form',
  imports: [
    FormField,
    ButtonModule,
    DatePickerModule,
    InputNumberModule,
    TextareaModule,
  ],
  templateUrl: './manual-entry-form.html',
  styleUrl: './manual-entry-form.scss',
  encapsulation: ViewEncapsulation.None,
})
export class ManualEntryForm {
  private readonly goals = inject(GoalsService);

  readonly goalId = input.required<string>();
  readonly year = input.required<number>();
  /** The entry being edited, or `null` to add a new one. */
  readonly entry = input<ManualEntryView | null>(null);

  readonly saved = output<void>();
  readonly cancelled = output<void>();

  // region state
  protected readonly firstDay = computed(() => new Date(this.year(), 0, 1));
  protected readonly lastDay = computed(() => new Date(this.year(), 11, 31));

  /** Reset from the inputs, so the form follows the entry it edits. */
  private readonly model = linkedSignal<ManualEntryModel>(() => {
    const entry = this.entry();
    return entry
      ? {
          eventDate: polishDayAsLocalDate(entry.eventDate),
          value: entry.value,
          note: entry.note ?? '',
        }
      : { eventDate: this.defaultDay(), value: null, note: '' };
  });

  protected readonly entryForm = form(this.model, (path) => {
    validate(path.eventDate, ({ value }) => {
      const day = value();
      return day instanceof Date && day.getFullYear() === this.year()
        ? undefined
        : { kind: 'goalYear', message: `Wybierz dzień z roku ${this.year()}.` };
    });
    validate(path.value, ({ value }) => {
      const amount = value();
      return typeof amount === 'number' && Number.isFinite(amount) && amount
        ? undefined
        : { kind: 'nonZero', message: 'Podaj liczbę różną od zera.' };
    });
    maxLength(path.note, NOTE_MAX_LENGTH, {
      message: `Notatka może mieć najwyżej ${NOTE_MAX_LENGTH} znaków.`,
    });
  });

  protected readonly saving = signal(false);
  protected readonly apiError = signal<string | null>(null);
  protected readonly editing = computed(() => this.entry() !== null);
  protected readonly noteMaxLength = NOTE_MAX_LENGTH;
  // endregion

  // region actions
  protected submit(event: Event): void {
    event.preventDefault();
    if (this.saving()) return;
    const state = this.entryForm();
    if (state.invalid()) {
      state.markAsTouched();
      return;
    }
    const { eventDate, value, note } = this.model();
    const request: ManualEntryRequest = {
      eventDate: localNoonIso(eventDate),
      value: value as number,
      note: note.trim() || null,
    };
    const entry = this.entry();
    const save$ = entry
      ? this.goals.updateEntry(this.goalId(), entry.id, request)
      : this.goals.addEntry(this.goalId(), request);

    this.saving.set(true);
    this.apiError.set(null);
    save$.subscribe({
      next: () => {
        this.saving.set(false);
        this.saved.emit();
      },
      error: (error: unknown) => {
        console.warn('[goal-details] saving the manual entry failed', error);
        this.saving.set(false);
        this.apiError.set(
          apiErrorMessage(
            error,
            'Nie udało się zapisać wpisu. Spróbuj ponownie.',
          ),
        );
      },
    });
  }

  protected cancel(): void {
    this.cancelled.emit();
  }
  // endregion

  // region helpers
  /** Today, clamped into the goal year (31.12 for a past year, 1.01 for a future one). */
  private defaultDay(): Date {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const year = this.year();
    if (today.getFullYear() < year) return new Date(year, 0, 1);
    if (today.getFullYear() > year) return new Date(year, 11, 31);
    return today;
  }
  // endregion
}
