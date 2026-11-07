import { Pipe, PipeTransform } from '@angular/core';
import { daysInCalendarYear, type GoalView } from '@lifehub/domain';

/** Current and target of a goal, as the UI prints them. */
interface GoalProgressLabels {
  current: string;
  target: string;
  /** Extra context under the numbers, e.g. "95% z 365 dni"; `null` when none. */
  detail: string | null;
}

/** A goal number for display: integers as-is, fractions to one decimal. */
function formatGoalNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

/**
 * Attendance labels of a CALENDAR goal (ticket 003): qualified days over the
 * target days of the whole goal year — "1" of "347 dni", with the share
 * "95% z 365 dni" as the detail.
 */
function attendanceLabels(goal: GoalView): GoalProgressLabels {
  const percent = Math.round((goal.targetFactor ?? 0) * 1000) / 10;
  return {
    current: formatGoalNumber(goal.state.current ?? 0),
    target: `${formatGoalNumber(goal.state.target)} dni`,
    detail: `${formatGoalNumber(percent)}% z ${daysInCalendarYear(goal.year)} dni`,
  };
}

/**
 * Current/target labels of a goal. Grade-rank goals (`display` set) print the
 * grade labels ("6b+" / "7a", "—" before the first contribution); attendance
 * (CALENDAR) goals print days plus the share of the year; every other goal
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
 * attendance, "1 / 347 dni · 95% z 365 dni".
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
