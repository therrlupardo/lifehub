import {
  TaskStatus as TaskStatusRecord,
  taskStatusOf,
  type DayPlanTask,
} from '@lifehub/database';
import { Logger } from '@nestjs/common';
import {
  effectiveTaskStatus,
  storedTaskRef,
  type TaskRef,
  type TaskRefColumns,
  type TaskStatus,
  type TaskView,
} from '@lifehub/domain';
import type { TaskRefLookup } from './task-ref-resolver.registry';

/**
 * Mapping between Plan dnia rows and the domain / wire shapes (#121), shared
 * by the plan and the catch-up services.
 */

// region status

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

// endregion

// region Odwołanie

/** The Odwołanie a row stores; `null` without one (or, logged, of an unknown kind). */
export function taskRefOf(row: TaskRefColumns): TaskRef | null {
  const ref = storedTaskRef(row);
  if (!ref && row.refKind && row.refId) {
    Logger.warn(
      `Ignoring an Odwołanie of unknown kind ${row.refKind}`,
      'DayPlanRecords',
    );
  }
  return ref;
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
