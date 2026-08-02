import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import {
  CompetitionConfig,
  CompetitionEntryInput,
} from './competition/competition-ladder';

/** Boulder or rope — mirrors the API `Discipline` enum. */
export type Discipline = 'BOULDER' | 'ROPE';

/** Session format accepted by session creation — histogram or competition (#19). */
export type SessionFormat = 'HISTOGRAM' | 'COMPETITION';

/** Session format as returned by the history list (both kinds appear there). */
export type ListedSessionFormat = 'HISTOGRAM' | 'COMPETITION';

/** One bar of a session's compact histogram (#44), ordered by grade rank. */
export interface HistogramBucket {
  label: string;
  count: number;
  special: boolean; // the NULL-grade "Specjalne" bucket
}

/** A session as shown in the history list — enriched by the API (#44). */
export interface SessionListItem {
  id: string;
  date: string; // full ISO datetime
  discipline: Discipline;
  format: ListedSessionFormat;
  scaleName: string | null;
  name: string | null; // competition name; null for histogram
  totalAscents: number;
  histogram: HistogramBucket[];
  durationMin: number | null;
  kcal: number | null;
  notes: string | null;
}

/** One page of session history with an opaque cursor for infinite scroll. */
export interface SessionPage {
  items: SessionListItem[];
  nextCursor: string | null;
}

/** One rung of a grade scale. */
export interface Grade {
  id: string;
  scaleId: string;
  rank: number;
  label: string;
}

/** A grade scale with its ordered rungs (GET /api/climbing/scales). */
export interface GradeScale {
  id: string;
  name: string;
  discipline: Discipline | null;
  grades: Grade[];
}

/** One histogram row. `gradeId: null` is the "Specjalne" bucket (ungraded ascents). */
export interface SessionEntryInput {
  gradeId: string | null;
  count: number;
}

/** Request body for POST /api/climbing/sessions (histogram or competition format). */
export interface CreateSessionRequest {
  date: string; // full ISO datetime — never zeroed (dates convention)
  discipline?: Discipline;
  format: SessionFormat;
  name?: string; // COMPETITION only — required competition name
  scaleId?: string; // HISTOGRAM
  compConfig?: CompetitionConfig; // COMPETITION
  durationMin?: number;
  kcal?: number;
  notes?: string;
  entries?: SessionEntryInput[]; // HISTOGRAM
  competitionEntries?: CompetitionEntryInput[]; // COMPETITION
}

/** Reads grade scales and creates climbing sessions against the API. */
@Injectable({ providedIn: 'root' })
export class ClimbingService {
  private readonly http = inject(HttpClient);

  /** The user's grade scales with their ordered rungs. */
  listScales(): Observable<GradeScale[]> {
    return this.http.get<GradeScale[]>('/api/climbing/scales');
  }

  /** Creates a histogram session; resolves to the new session id. */
  createSession(request: CreateSessionRequest): Observable<{ id: string }> {
    return this.http.post<{ id: string }>('/api/climbing/sessions', request);
  }

  /**
   * One page of session history, newest first (#44). Pass the previous page's
   * `nextCursor` to fetch the next page for infinite scroll.
   */
  listSessions(
    cursor?: string | null,
    limit?: number,
  ): Observable<SessionPage> {
    let params = new HttpParams();
    if (cursor) params = params.set('cursor', cursor);
    if (limit) params = params.set('limit', String(limit));
    return this.http.get<SessionPage>('/api/climbing/sessions', { params });
  }

  /** Session counts for the header — currently just this year's total. */
  sessionStats(): Observable<{ thisYear: number }> {
    return this.http.get<{ thisYear: number }>('/api/climbing/stats');
  }
}
