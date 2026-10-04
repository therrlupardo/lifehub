import {
  Component,
  computed,
  input,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { CompetitionConfig, resultKind } from './competition-ladder';

/**
 * The competition "route map": one numbered square per route, coloured by its
 * result (zona / top / flash). Shared by the stepper summary (step 3, where a
 * square jumps back to step 2) and the history list (#44, read-only).
 */
@Component({
  selector: 'lh-competition-map',
  templateUrl: './competition-map.html',
  styleUrl: './competition-map.scss',
  // None so the BEM `lh-comp-map*` classes need no `::ng-deep`.
  encapsulation: ViewEncapsulation.None,
})
export class CompetitionMap {
  readonly config = input.required<CompetitionConfig>();
  readonly levels = input.required<number[]>();
  /** Squares are buttons emitting `squareClick`; otherwise plain tiles. */
  readonly interactive = input(false);

  readonly squareClick = output<number>();

  protected readonly squares = computed(() =>
    this.levels().map((level, i) => ({
      position: i + 1,
      kind: resultKind(level, this.config()),
    })),
  );
}
