import {
  Component,
  computed,
  input,
  linkedSignal,
  model,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { FormValueControl } from '@angular/forms/signals';
import { LAST_DAY_OF_MONTH, type MonthDay, type Rhythm } from '@lifehub/domain';
import { SelectButtonModule } from 'primeng/selectbutton';
import { WEEKDAY_SHORT_LABELS } from '../rhythm-label/rhythm-labels';

type RhythmType = Rhythm['type'];

interface DayOption<Value> {
  label: string;
  value: Value;
}

/** First pick when switching to weekdays / month days with nothing kept yet. */
const DEFAULT_WEEKDAYS: readonly number[] = [0];
const DEFAULT_MONTH_DAYS: readonly MonthDay[] = [1];

const MONTH_DAY_COUNT = 31;

/** Month days in grid order, "ostatni" last. */
function sortMonthDays(days: readonly MonthDay[]): MonthDay[] {
  const position = (day: MonthDay) =>
    day === LAST_DAY_OF_MONTH ? MONTH_DAY_COUNT + 1 : day;
  return [...days].sort((left, right) => position(left) - position(right));
}

/** `list` with `item` added, or removed when it is already there. */
function toggled<Item>(list: readonly Item[], item: Item): Item[] {
  return list.includes(item)
    ? list.filter((entry) => entry !== item)
    : [...list, item];
}

/**
 * Editor of a Rytm (#106, #119): Codziennie / Dni tygodnia (any set) / Dni
 * miesiąca (1–31 + "ostatni", any set). Two-way `value` — usable as a signal
 * forms control (`[formField]`) or with `[(value)]`. An empty day set is a
 * valid intermediate state here; the host's validation (`isValidRhythm`) is
 * what rejects it. The days picked for one type are kept while another type is
 * shown, so switching back restores them.
 */
@Component({
  selector: 'lh-rhythm-editor',
  imports: [FormsModule, SelectButtonModule],
  templateUrl: './rhythm-editor.html',
  styleUrl: './rhythm-editor.scss',
  encapsulation: ViewEncapsulation.None,
})
export class RhythmEditor implements FormValueControl<Rhythm> {
  readonly value = model.required<Rhythm>();
  /** Bound by `[formField]`: marks the day grid as invalid. */
  readonly invalid = input(false);
  readonly disabled = input(false);
  /** Lets `[formField]` mark the field touched on the first pick. */
  readonly touch = output<void>();

  // region options
  protected readonly typeOptions: DayOption<RhythmType>[] = [
    { label: 'Codziennie', value: 'daily' },
    { label: 'Dni tygodnia', value: 'weekdays' },
    { label: 'Dni miesiąca', value: 'monthDays' },
  ];
  protected readonly weekdayOptions: DayOption<number>[] =
    WEEKDAY_SHORT_LABELS.map((label, weekday) => ({ label, value: weekday }));
  protected readonly monthDayOptions: DayOption<MonthDay>[] = [
    ...Array.from({ length: MONTH_DAY_COUNT }, (_, index) => ({
      label: String(index + 1),
      value: index + 1,
    })),
    { label: 'ostatni', value: LAST_DAY_OF_MONTH },
  ];
  // endregion

  // region state
  protected readonly type = computed(() => this.value().type);

  private readonly keptWeekdays = linkedSignal<Rhythm, readonly number[]>({
    source: this.value,
    computation: (rhythm, previous) =>
      rhythm.type === 'weekdays'
        ? rhythm.weekdays
        : (previous?.value ?? DEFAULT_WEEKDAYS),
  });
  private readonly keptMonthDays = linkedSignal<Rhythm, readonly MonthDay[]>({
    source: this.value,
    computation: (rhythm, previous) =>
      rhythm.type === 'monthDays'
        ? rhythm.days
        : (previous?.value ?? DEFAULT_MONTH_DAYS),
  });

  protected readonly selectedWeekdays = computed(
    () => new Set<number>(this.keptWeekdays()),
  );
  protected readonly selectedMonthDays = computed(
    () => new Set<MonthDay>(this.keptMonthDays()),
  );
  // endregion

  // region actions
  protected setType(type: RhythmType): void {
    switch (type) {
      case 'daily':
        this.update({ type: 'daily' });
        return;
      case 'weekdays':
        this.update({ type: 'weekdays', weekdays: [...this.keptWeekdays()] });
        return;
      case 'monthDays':
        this.update({ type: 'monthDays', days: [...this.keptMonthDays()] });
        return;
    }
  }

  protected toggleWeekday(weekday: number): void {
    this.update({
      type: 'weekdays',
      weekdays: toggled(this.keptWeekdays(), weekday).sort(
        (left, right) => left - right,
      ),
    });
  }

  protected toggleMonthDay(day: MonthDay): void {
    this.update({
      type: 'monthDays',
      days: sortMonthDays(toggled(this.keptMonthDays(), day)),
    });
  }

  private update(rhythm: Rhythm): void {
    this.value.set(rhythm);
    this.touch.emit();
  }
  // endregion
}
