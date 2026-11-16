import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import type {
  CatchUpSuggestionView,
  CreateTaskRequest,
  DayPlanView,
  DaySummaryView,
  RecurringTaskRequest,
  RecurringTaskView,
  TaskView,
  UpdateRecurringTaskRequest,
  UpdateTaskRequest,
} from '@lifehub/domain';

const API = '/api/day-plan';

/**
 * HTTP client of the Plan dnia API (#121, `docs/day-plan.md`). Days travel as
 * Polish calendar days `YYYY-MM-DD`; wire shapes come from `@lifehub/domain`.
 * Shared by the Kokpit tile and day plan screen (#122), the Wieczorne
 * planowanie wizard (#123) and the Zadania cykliczne screen (#124).
 */
@Injectable({ providedIn: 'root' })
export class DayPlanService {
  private readonly http = inject(HttpClient);

  // region days and tasks

  /** The day axis: one summary per day of `from`…`to` (both inclusive, ≤ 62 days). */
  days(from: string, to: string): Observable<DaySummaryView[]> {
    return this.http.get<DaySummaryView[]>(`${API}/days`, {
      params: { from, to },
    });
  }

  /** The Plan dnia of `date`, Zadania in manual order. */
  day(date: string): Observable<DayPlanView> {
    return this.http.get<DayPlanView>(`${API}/days/${date}`);
  }

  /** Marks the plan of `date` Ułożony (end of Wieczorne planowanie). */
  approve(date: string): Observable<DayPlanView> {
    return this.http.post<DayPlanView>(`${API}/days/${date}/approve`, {});
  }

  /** Appends a one-off Zadanie to the plan of `date`. */
  createTask(date: string, request: CreateTaskRequest): Observable<TaskView> {
    return this.http.post<TaskView>(`${API}/days/${date}/tasks`, request);
  }

  /** Every Zadanie of `date`, in the new order. */
  reorder(date: string, taskIds: readonly string[]): Observable<DayPlanView> {
    return this.http.put<DayPlanView>(`${API}/days/${date}/order`, {
      taskIds,
    });
  }

  /** Edits a Zadanie — any subset; `status` ticks, unticks or skips it. */
  updateTask(id: string, request: UpdateTaskRequest): Observable<TaskView> {
    return this.http.patch<TaskView>(`${API}/tasks/${id}`, request);
  }

  removeTask(id: string): Observable<void> {
    return this.http.delete<void>(`${API}/tasks/${id}`);
  }

  // endregion

  // region catch-up (Nadrobienie)

  /** Nadrobienie suggestions for planning `date`. */
  catchUp(date: string): Observable<CatchUpSuggestionView[]> {
    return this.http.get<CatchUpSuggestionView[]>(
      `${API}/days/${date}/catch-up`,
    );
  }

  /** Copies the suggested Zadanie onto `date`; returns the copy. */
  acceptCatchUp(date: string, taskId: string): Observable<TaskView> {
    return this.http.post<TaskView>(
      `${API}/days/${date}/catch-up/${taskId}/accept`,
      {},
    );
  }

  dismissCatchUp(date: string, taskId: string): Observable<void> {
    return this.http.post<void>(
      `${API}/days/${date}/catch-up/${taskId}/dismiss`,
      {},
    );
  }

  // endregion

  // region recurring tasks (Zadania cykliczne)

  recurringTasks(): Observable<RecurringTaskView[]> {
    return this.http.get<RecurringTaskView[]>(`${API}/recurring-tasks`);
  }

  createRecurringTask(
    request: RecurringTaskRequest,
  ): Observable<RecurringTaskView> {
    return this.http.post<RecurringTaskView>(`${API}/recurring-tasks`, request);
  }

  updateRecurringTask(
    id: string,
    request: UpdateRecurringTaskRequest,
  ): Observable<RecurringTaskView> {
    return this.http.patch<RecurringTaskView>(
      `${API}/recurring-tasks/${id}`,
      request,
    );
  }

  removeRecurringTask(id: string): Observable<void> {
    return this.http.delete<void>(`${API}/recurring-tasks/${id}`);
  }

  // endregion
}
