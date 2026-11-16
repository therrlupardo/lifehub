import {
  CatchUpOutcome as CatchUpOutcomeRecord,
  type Prisma,
  TaskStatus as TaskStatusRecord,
  type DayPlanTask,
} from '@lifehub/database';
import { Logger } from '@nestjs/common';
import {
  effectiveTaskStatus,
  isTaskRefKind,
  type CatchUpOutcome,
  type TaskRef,
  type TaskStatus,
  type TaskView,
} from '@lifehub/domain';
import type { TaskRefLookup } from './task-ref-resolver.registry';

/**
 * Mapping between Plan dnia rows and the domain / wire shapes (#121), shared
 * by the plan and the catch-up services.
 */

/** Zadania in manual order; creation breaks ties of a concurrent append. */
export const TASK_ORDER: Prisma.DayPlanTaskOrderByWithRelationInput[] = [
  { position: 'asc' },
  { createdAt: 'asc' },
];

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

// region status

export function taskStatusOf(record: TaskStatusRecord): TaskStatus {
  switch (record) {
    case TaskStatusRecord.TODO:
      return 'todo';
    case TaskStatusRecord.DONE:
      return 'done';
    case TaskStatusRecord.SKIPPED:
      return 'skipped';
  }
}

export function taskStatusRecordOf(status: TaskStatus): TaskStatusRecord {
  switch (status) {
    case 'todo':
      return TaskStatusRecord.TODO;
    case 'done':
      return TaskStatusRecord.DONE;
    case 'skipped':
      return TaskStatusRecord.SKIPPED;
  }
}

export function catchUpOutcomeOf(
  record: CatchUpOutcomeRecord | null,
): CatchUpOutcome | null {
  switch (record) {
    case CatchUpOutcomeRecord.ACCEPTED:
      return 'accepted';
    case CatchUpOutcomeRecord.DISMISSED:
      return 'dismissed';
    case null:
      return null;
  }
}

// endregion

// region Odwołanie

/** The two Odwołanie columns of a Zadanie or a Zadanie cykliczne. */
interface TaskRefColumns {
  refKind: string | null;
  refId: string | null;
}

/** The Odwołanie a row stores; `null` without one (or, logged, of an unknown kind). */
export function taskRefOf(row: TaskRefColumns): TaskRef | null {
  if (!row.refKind || !row.refId) return null;
  if (!isTaskRefKind(row.refKind)) {
    Logger.warn(
      `Ignoring an Odwołanie of unknown kind ${row.refKind}`,
      'DayPlanRecords',
    );
    return null;
  }
  return { kind: row.refKind, id: row.refId };
}

/**
 * The columns storing `ref`; `undefined` (not sent) stays `undefined` so a
 * PATCH leaves the Odwołanie alone.
 */
export function taskRefColumnsOf(
  ref: TaskRef | null | undefined,
): TaskRefColumns | undefined {
  if (ref === undefined) return undefined;
  return { refKind: ref?.kind ?? null, refId: ref?.id ?? null };
}

// endregion

/**
 * A note as stored: trimmed, blank = `null`; `undefined` (not sent) stays
 * `undefined` so a PATCH leaves the note alone.
 */
export function normalizedNote(
  note: string | null | undefined,
): string | null | undefined {
  if (note === undefined || note === null) return note;
  return note.trim() || null;
}

/**
 * The wire view of a stored Zadanie of `day`, its status as of `today` — done
 * when `refs` says its Odwołanie was done that day.
 */
export function taskViewOf(
  task: DayPlanTask,
  day: string,
  today: string,
  refs: TaskRefLookup,
): TaskView {
  const ref = taskRefOf(task);
  return {
    id: task.id,
    title: task.title,
    note: task.note,
    status: effectiveTaskStatus(
      taskStatusOf(task.status),
      day,
      today,
      refs.isDone(ref, day),
    ),
    recurringTaskId: task.recurringTaskId,
    copiedFromId: task.copiedFromId,
    ref: refs.view(ref, day),
  };
}
