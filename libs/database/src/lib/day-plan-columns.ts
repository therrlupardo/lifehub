import {
  CatchUpOutcome,
  type Prisma,
  TaskStatus,
} from '../generated/prisma/client';

/**
 * Plan dnia column values ↔ their domain shapes (#121), shared by the API and
 * the scheduler (#126), which both read the Plan dnia tables. The returned
 * unions are `TaskStatus` / `CatchUpOutcome` of `@lifehub/domain`.
 */

/** Zadania in manual order; creation breaks ties of a concurrent append. */
export const DAY_PLAN_TASK_ORDER: Prisma.DayPlanTaskOrderByWithRelationInput[] =
  [{ position: 'asc' }, { createdAt: 'asc' }];

// region calendar day column

/** A `YYYY-MM-DD` day as the value of a `@db.Date` column (UTC midnight). */
export function dateColumnOf(day: string): Date {
  return new Date(`${day}T00:00:00.000Z`);
}

/** The `YYYY-MM-DD` day a `@db.Date` column holds. */
export function dayOfDateColumn(date: Date): string {
  return date.toISOString().slice(0, 10);
}

// endregion

// region enums

export function taskStatusOf(record: TaskStatus): 'todo' | 'done' | 'skipped' {
  switch (record) {
    case TaskStatus.TODO:
      return 'todo';
    case TaskStatus.DONE:
      return 'done';
    case TaskStatus.SKIPPED:
      return 'skipped';
  }
}

export function catchUpOutcomeOf(
  record: CatchUpOutcome | null,
): 'accepted' | 'dismissed' | null {
  switch (record) {
    case CatchUpOutcome.ACCEPTED:
      return 'accepted';
    case CatchUpOutcome.DISMISSED:
      return 'dismissed';
    case null:
      return null;
  }
}

// endregion
