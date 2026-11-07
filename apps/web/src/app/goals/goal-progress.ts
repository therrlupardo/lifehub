import { Pipe, PipeTransform } from '@angular/core';
import type { GoalView } from '@lifehub/domain';
import {
  attendanceDaysLabel,
  attendancePercentLabel,
} from '../shared/attendance/attendance-labels';

/** Current and target of a goal, as the UI prints them. */
interface GoalProgressLabels {
  current: string;
  target: string;
  /** Extra context under the numbers, e.g. "312/358 dni"; `null` when none. */
  detail: string | null;
}

/** A goal number for display: integers as-is, fractions to one decimal. */
function formatGoalNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

/**
 * Attendance labels of a CALENDAR goal (ticket 003): its target is
 * `targetFactor × elapsed days`, so the elapsed days are recovered from it —
 * "87%" of "95%", with "312/358 dni" as the detail.
 */
function attendanceLabels(goal: GoalView): GoalProgressLabels {
  const factor = goal.targetFactor ?? 0;
  const elapsedDays = factor > 0 ? Math.round(goal.state.target / factor) : 0;
  const qualifiedDays = goal.state.current ?? 0;
  return {
    current: attendancePercentLabel(qualifiedDays, elapsedDays),
    target: `${formatGoalNumber(Math.round(factor * 1000) / 10)}%`,
    detail: attendanceDaysLabel(qualifiedDays, elapsedDays),
  };
}

/**
 * Current/target labels of a goal. Grade-rank goals (`display` set) print the
 * grade labels ("6b+" / "7a", "—" before the first contribution); attendance
 * (CALENDAR) goals print percentages plus the day count; every other goal
 * prints its numbers, with no contributions counting as 0.
 */
export function goalProgressLabels(goal: GoalView): GoalProgressLabels {
  if (goal.display) {
    return {
      current: goal.display.current ?? '—',
      target: goal.display.target,
      detail: null,
    };
  }
  switch (goal.targetKind) {
    case 'CALENDAR':
      return attendanceLabels(goal);
    case 'FIXED':
      return {
        current: formatGoalNumber(goal.state.current ?? 0),
        target: formatGoalNumber(goal.state.target),
        detail: null,
      };
  }
}

/**
 * "current / target" of a goal, e.g. "12 / 50", "6b+ / 7a" or, for
 * attendance, "87% / 95% · 312/358 dni".
 *
 * Usage: `{{ goal | goalProgress }}`.
 */
@Pipe({ name: 'goalProgress' })
export class GoalProgressPipe implements PipeTransform {
  transform(goal: GoalView): string {
    const { current, target, detail } = goalProgressLabels(goal);
    const progress = `${current} / ${target}`;
    return detail ? `${progress} · ${detail}` : progress;
  }
}
