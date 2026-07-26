import { Component, computed, input, ViewEncapsulation } from '@angular/core';
import { GoalWithState } from '../goals';

/**
 * A single annual goal as a dashboard tile: cumulative value against its
 * target, progress bar, achieved badge, and — for CUMULATIVE goals — the pace
 * against where the calendar says it should be by now (ticket 001).
 */
@Component({
  selector: 'lh-goal-tile',
  imports: [],
  templateUrl: './goal-tile.html',
  styleUrl: './goal-tile.scss',
  encapsulation: ViewEncapsulation.None,
})
export class GoalTile {
  readonly goal = input.required<GoalWithState>();

  protected readonly current = computed(() => this.goal().state.current ?? 0);
  protected readonly target = computed(() => this.goal().state.target);
  protected readonly achieved = computed(() => this.goal().state.achieved);

  /** Fill ratio 0–100, clamped; 0 when the target is non-positive. */
  protected readonly percent = computed(() => {
    const target = this.target();
    if (target <= 0) return 0;
    return Math.min(
      100,
      Math.max(0, Math.round((this.current() / target) * 100)),
    );
  });

  protected readonly pace = computed(() => this.goal().state.pace);

  /** Ahead of / behind the linearly expected value; null for THRESHOLD goals. */
  protected readonly ahead = computed(() => {
    const pace = this.pace();
    return pace ? pace.delta >= 0 : null;
  });

  protected format(value: number): string {
    return Number.isInteger(value) ? String(value) : value.toFixed(1);
  }
}
