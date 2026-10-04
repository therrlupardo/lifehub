import { Component, computed, input, ViewEncapsulation } from '@angular/core';
import type { GoalView } from '@lifehub/domain';
import { formatGoalNumber, goalProgressLabels } from '../goal-progress';

/**
 * A single annual goal as a dashboard tile: current value against its target
 * (grade labels for grade-rank goals), progress bar, achieved badge, and — for
 * CUMULATIVE goals — the pace against where the calendar says it should be by
 * now (ticket 001). Link-free on purpose: the dashboard panel wraps it in a
 * link, while the goal details screen reuses it as-is.
 */
@Component({
  selector: 'lh-goal-tile',
  imports: [],
  templateUrl: './goal-tile.html',
  styleUrl: './goal-tile.scss',
  encapsulation: ViewEncapsulation.None,
})
export class GoalTile {
  readonly goal = input.required<GoalView>();

  protected readonly labels = computed(() => goalProgressLabels(this.goal()));
  protected readonly achieved = computed(() => this.goal().state.achieved);

  /** Fill ratio 0–100, clamped; 0 when the target is non-positive. */
  protected readonly percent = computed(() => {
    const { target, current } = this.goal().state;
    if (target <= 0) return 0;
    return Math.min(
      100,
      Math.max(0, Math.round(((current ?? 0) / target) * 100)),
    );
  });

  protected readonly pace = computed(() => this.goal().state.pace);

  /** Ahead of / behind the linearly expected value; null for THRESHOLD goals. */
  protected readonly ahead = computed(() => {
    const pace = this.pace();
    return pace ? pace.delta >= 0 : null;
  });

  protected format(value: number): string {
    return formatGoalNumber(value);
  }
}
