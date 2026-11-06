import { HttpClient, HttpContext } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import type {
  ContributionView,
  CreateGoalRequest,
  GoalView,
  ManualEntryRequest,
  ManualEntryView,
  UpdateGoalRequest,
} from '@lifehub/domain';
import { ROUTE_RESOURCE } from '../errors/error.interceptor';

/** HTTP client of the goals API (#46–#49). Wire shapes come from `@lifehub/domain`. */
@Injectable({ providedIn: 'root' })
export class GoalsService {
  private readonly http = inject(HttpClient);

  /** Goals of `year` (defaults server-side to the current year). */
  list(year?: number): Observable<GoalView[]> {
    const params = year === undefined ? undefined : { year };
    return this.http.get<GoalView[]>('/api/goals', { params });
  }

  /** The goal a `/goals/:id` route is about — a 404 shows the not-found page. */
  get(id: string): Observable<GoalView> {
    return this.http.get<GoalView>(`/api/goals/${id}`, {
      context: new HttpContext().set(ROUTE_RESOURCE, true),
    });
  }

  create(request: CreateGoalRequest): Observable<{ id: string }> {
    return this.http.post<{ id: string }>('/api/goals', request);
  }

  update(id: string, request: UpdateGoalRequest): Observable<GoalView> {
    return this.http.patch<GoalView>(`/api/goals/${id}`, request);
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`/api/goals/${id}`);
  }

  contributions(id: string): Observable<ContributionView[]> {
    return this.http.get<ContributionView[]>(`/api/goals/${id}/contributions`);
  }

  entries(id: string): Observable<ManualEntryView[]> {
    return this.http.get<ManualEntryView[]>(`/api/goals/${id}/entries`);
  }

  addEntry(
    id: string,
    request: ManualEntryRequest,
  ): Observable<{ id: string }> {
    return this.http.post<{ id: string }>(`/api/goals/${id}/entries`, request);
  }

  updateEntry(
    id: string,
    entryId: string,
    request: ManualEntryRequest,
  ): Observable<ManualEntryView> {
    return this.http.patch<ManualEntryView>(
      `/api/goals/${id}/entries/${entryId}`,
      request,
    );
  }

  removeEntry(id: string, entryId: string): Observable<void> {
    return this.http.delete<void>(`/api/goals/${id}/entries/${entryId}`);
  }
}
