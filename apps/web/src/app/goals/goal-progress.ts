import { Pipe, PipeTransform } from '@angular/core';
import type { GoalView } from '@lifehub/domain';

/** Current and target of a goal, as the UI prints them. */
interface GoalProgressLabels {
  current: string;
  target: string;
}

/** A goal number for display: integers as-is, fractions to one decimal. */
export function formatGoalNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

/**
 * Current/target labels of a goal. Grade-rank goals (`display` set) print the
 * grade labels ("6b+" / "7a", "—" before the first contribution); every other
 * goal prints its numbers, with no contributions counting as 0.
 */
export function goalProgressLabels(goal: GoalView): GoalProgressLabels {
  if (goal.display) {
    return {
      current: goal.display.current ?? '—',
      target: goal.display.target,
    };
  }
  return {
    current: formatGoalNumber(goal.state.current ?? 0),
    target: formatGoalNumber(goal.state.target),
  };
}

/**
 * "current / target" of a goal, e.g. "12 / 50" or "6b+ / 7a".
 *
 * Usage: `{{ goal | goalProgress }}`.
 */
@Pipe({ name: 'goalProgress' })
export class GoalProgressPipe implements PipeTransform {
  transform(goal: GoalView): string {
    const { current, target } = goalProgressLabels(goal);
    return `${current} / ${target}`;
  }
}
