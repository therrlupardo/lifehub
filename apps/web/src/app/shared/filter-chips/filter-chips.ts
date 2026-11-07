import {
  Component,
  computed,
  input,
  model,
  ViewEncapsulation,
} from '@angular/core';

/** One chip of a `lh-filter-chips` group. */
export interface FilterChipOption<Value extends string = string> {
  value: Value;
  label: string;
}

/**
 * A wrapping row of pill-shaped toggle chips — the quick-filter look of the
 * climbing history presets. `multiple` lets any number of chips be on;
 * otherwise picking a chip replaces the selection and picking it again turns
 * it off. With `allLabel`, a leading chip (e.g. "Wszystkie") is on while
 * nothing is selected and clears the selection. Two-way `selected`.
 */
@Component({
  selector: 'lh-filter-chips',
  template: `
    <div
      class="lh-filter-chips"
      role="group"
      [attr.aria-label]="ariaLabel()"
      [attr.data-testid]="testId()"
    >
      @if (allLabel(); as label) {
        <button
          type="button"
          class="lh-filter-chips__chip"
          [class.lh-filter-chips__chip--active]="selected().length === 0"
          [attr.aria-pressed]="selected().length === 0"
          (click)="selected.set([])"
          [attr.data-testid]="testId() + '-all'"
        >
          {{ label }}
        </button>
      }
      @for (option of options(); track option.value) {
        <button
          type="button"
          class="lh-filter-chips__chip"
          [class.lh-filter-chips__chip--active]="
            selectedSet().has(option.value)
          "
          [attr.aria-pressed]="selectedSet().has(option.value)"
          (click)="toggle(option.value)"
          [attr.data-testid]="testId() + '-' + option.value"
        >
          {{ option.label }}
        </button>
      }
    </div>
  `,
  styleUrl: './filter-chips.scss',
  encapsulation: ViewEncapsulation.None,
})
export class FilterChips<Value extends string = string> {
  readonly options = input.required<readonly FilterChipOption<Value>[]>();
  /** The values that are on, in `options` order. */
  readonly selected = model<readonly Value[]>([]);
  /** Any number of chips may be on (else at most one). */
  readonly multiple = input(false);
  /** Label of the leading "everything" chip; none when empty. */
  readonly allLabel = input('');
  /** Accessible name of the group. */
  readonly ariaLabel = input.required<string>();
  /** `data-testid` of the group; each chip gets `<testId>-<value>`. */
  readonly testId = input('filter-chips');

  protected readonly selectedSet = computed(
    () => new Set<string>(this.selected()),
  );

  protected toggle(value: Value): void {
    const isOn = this.selectedSet().has(value);
    if (!this.multiple()) {
      this.selected.set(isOn ? [] : [value]);
      return;
    }
    const next = new Set(this.selected());
    if (isOn) next.delete(value);
    else next.add(value);
    this.selected.set(
      this.options()
        .map((option) => option.value)
        .filter((optionValue) => next.has(optionValue)),
    );
  }
}
