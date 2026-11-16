import type { Rhythm } from '../notifications/rhythm';
import type { TaskStatus } from './day-plan';
import type { TaskRef, TaskRefKind } from './task-ref';

/**
 * Wire contracts of the Plan dnia API (#121) — shared by the NestJS controller
 * and the Angular client. Days travel as Polish calendar days `YYYY-MM-DD`,
 * moments as ISO strings. Model: `docs/day-plan.md`.
 */

// region Odwołanie

/**
 * The object an Odwołanie points at, as its module resolves it. Absent
 * (`ref: null`) when there is no Odwołanie or its object is gone (a deleted or
 * archived routine) — the Zadanie then reads as a plain one.
 */
export interface TaskRefTargetView {
  kind: TaskRefKind;
  id: string;
  /** The object's own name (e.g. the routine's), not the Zadanie's title. */
  title: string;
  /** Where clicking the Zadanie leads, an app path — `/training/routines/:id`. */
  url: string;
}

/** The Odwołanie of a Zadanie of one day. */
export interface TaskRefView extends TaskRefTargetView {
  /** The object was done on the Zadanie's day — the Zadanie then reads `done`. */
  done: boolean;
}

// endregion

// region plan and tasks

/** One Zadanie of a Plan dnia, with its state as of the read. */
export interface TaskView {
  id: string;
  title: string;
  note: string | null;
  /**
   * Derived on read: `done` when its Odwołanie was done that day (whatever is
   * stored), otherwise as stored — and a past day's unfinished Zadanie reads
   * `skipped` (Pominięte).
   */
  status: TaskStatus;
  /** The Zadanie cykliczne this is an occurrence of; `null` for a one-off. */
  recurringTaskId: string | null;
  /** The pominięte Zadanie this one nadrabia (Nadrobienie); `null` otherwise. */
  copiedFromId: string | null;
  ref: TaskRefView | null;
}

/** `GET /api/day-plan/days/:date` — the Plan dnia of one day, tasks in manual order. */
export interface DayPlanView {
  date: string;
  /** `false` = brak planu (nothing was ever put on the day). */
  exists: boolean;
  /** When the plan became Ułożony; `null` = not (yet) Ułożony. */
  plannedAt: string | null;
  tasks: TaskView[];
}

/** One day of `GET /api/day-plan/days?from=&to=` — the day axis. */
export interface DaySummaryView {
  date: string;
  exists: boolean;
  planned: boolean;
  /** Zadania of the day, counting occurrences that will appear when it is opened. */
  taskCount: number;
  doneCount: number;
}

/** Body of `POST /api/day-plan/days/:date/tasks` — a one-off Zadanie, appended last. */
export interface CreateTaskRequest {
  title: string;
  note?: string | null;
  /** An Odwołanie; its object must be visible to the user (404 otherwise). */
  ref?: TaskRef | null;
}

/**
 * Body of `PATCH /api/day-plan/tasks/:id` — any subset; `status` ticks/unticks/
 * skips (stored; a Zadanie whose Odwołanie was done that day keeps reading
 * `done`), `ref: null` removes the Odwołanie.
 */
export interface UpdateTaskRequest {
  title?: string;
  note?: string | null;
  status?: TaskStatus;
  ref?: TaskRef | null;
}

/** Body of `PUT /api/day-plan/days/:date/order` — every Zadanie of the day, in the new order. */
export interface ReorderTasksRequest {
  taskIds: string[];
}

// endregion

// region recurring tasks

/** Body of `POST /api/day-plan/recurring-tasks` — a Zadanie cykliczne. */
export interface RecurringTaskRequest {
  title: string;
  note?: string | null;
  rhythm: Rhythm;
  /** Defaults to `true`; an inactive template stops producing occurrences. */
  active?: boolean;
  /** An Odwołanie its occurrences copy; its object must be visible to the user. */
  ref?: TaskRef | null;
}

/** Body of `PATCH /api/day-plan/recurring-tasks/:id` — affects only days without an occurrence yet. */
export type UpdateRecurringTaskRequest = Partial<
  Required<Omit<RecurringTaskRequest, 'note' | 'ref'>> & {
    note: string | null;
    ref: TaskRef | null;
  }
>;

/** A Zadanie cykliczne as listed by `GET /api/day-plan/recurring-tasks`. */
export interface RecurringTaskView {
  id: string;
  title: string;
  note: string | null;
  rhythm: Rhythm;
  active: boolean;
  ref: TaskRefTargetView | null;
}

// endregion

// region catch-up

/** `GET /api/day-plan/days/:date/catch-up` — one Nadrobienie suggestion for that day. */
export interface CatchUpSuggestionView {
  /** The pominięte one-off Zadanie; accept/dismiss address it by this id. */
  taskId: string;
  title: string;
  note: string | null;
  /** The day of the last Ułożony plan it comes from. */
  fromDate: string;
}

// endregion
