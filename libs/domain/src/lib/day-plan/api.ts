import type { Rhythm } from '../notifications/rhythm';
import type { TaskStatus } from './day-plan';

/**
 * Wire contracts of the Plan dnia API (#121) — shared by the NestJS controller
 * and the Angular client. Days travel as Polish calendar days `YYYY-MM-DD`,
 * moments as ISO strings. Model: `docs/day-plan.md`.
 */

// region plan and tasks

/** One Zadanie of a Plan dnia, with its state as of the read. */
export interface TaskView {
  id: string;
  title: string;
  note: string | null;
  /** Pominięte is also derived: a past day's unfinished Zadanie reads `skipped`. */
  status: TaskStatus;
  /** The Zadanie cykliczne this is an occurrence of; `null` for a one-off. */
  recurringTaskId: string | null;
  /** The pominięte Zadanie this one nadrabia (Nadrobienie); `null` otherwise. */
  copiedFromId: string | null;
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
}

/** Body of `PATCH /api/day-plan/tasks/:id` — any subset; `status` ticks/unticks/skips. */
export interface UpdateTaskRequest {
  title?: string;
  note?: string | null;
  status?: TaskStatus;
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
}

/** Body of `PATCH /api/day-plan/recurring-tasks/:id` — affects only days without an occurrence yet. */
export type UpdateRecurringTaskRequest = Partial<
  Required<Omit<RecurringTaskRequest, 'note'>> & { note: string | null }
>;

/** A Zadanie cykliczne as listed by `GET /api/day-plan/recurring-tasks`. */
export interface RecurringTaskView {
  id: string;
  title: string;
  note: string | null;
  rhythm: Rhythm;
  active: boolean;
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
