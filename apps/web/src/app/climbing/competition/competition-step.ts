import {
  Component,
  computed,
  input,
  output,
  ViewEncapsulation,
} from '@angular/core';
import {
  CompetitionConfig,
  ladder,
  summarize,
  topLevel,
} from './competition-ladder';

/**
 * Step 2 of the competition session flow: live counters + one "level bar" row
 * per route. Purely presentational — the parent owns the `levels` signal and
 * applies the delta emitted through `levelChange` (prototype 019, variant A).
 * With `readonly` it shows a saved result (history list, #44) without editing.
 */
@Component({
  selector: 'lh-competition-step',
  templateUrl: './competition-step.html',
  styleUrl: './competition-step.scss',
  // None so the BEM `lh-comp-*` classes need no `::ng-deep` for nested markup.
  encapsulation: ViewEncapsulation.None,
})
export class CompetitionStep {
  readonly config = input.required<CompetitionConfig>();
  readonly levels = input.required<number[]>();
  /** Display only: segments are inert and no `levelChange` is emitted. */
  readonly readonly = input(false);

  readonly levelChange = output<{ index: number; level: number }>();

  protected readonly rungs = computed(() => ladder(this.config()));
  protected readonly counters = computed(() =>
    summarize(this.levels(), this.config()),
  );
  protected readonly topAt = computed(() => topLevel(this.config()));

  /**
   * Fill-to-here tap: tapping the already-active rung of a route steps it
   * down by one (undo), otherwise it fills the bar up to that rung.
   */
  protected onTap(index: number, lvl: number): void {
    if (this.readonly()) return;
    const current = this.levels()[index];
    this.levelChange.emit({ index, level: current === lvl ? lvl - 1 : lvl });
  }
}
