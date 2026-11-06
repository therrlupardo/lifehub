import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { ChartGranularity, GradeChartView } from '@lifehub/domain';
import { Observable } from 'rxjs';
import { ROUTE_RESOURCE } from '../errors/error.interceptor';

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

/** One discipline block of a listed session, with its own histogram (#67). */
export interface SessionBlockSummary {
  discipline: Discipline;
  scaleName: string;
  totalAscents: number;
  histogram: HistogramBucket[];
}

/** A competition's format and per-route results (ordered by position). */
export interface CompetitionSummary {
  config: CompetitionConfig;
  entries: CompetitionEntryInput[];
}

/**
 * A session as shown in the history list — enriched by the API (#44). A
 * combined boulder + rope training (#67) has two `disciplines` and two `blocks`;
 * a competition has one discipline and no blocks.
 */
export interface SessionListItem {
  id: string;
  date: string; // full ISO datetime
  disciplines: Discipline[];
  format: ListedSessionFormat;
  name: string | null; // competition name; null for histogram
  totalAscents: number;
  blocks: SessionBlockSummary[];
  competition: CompetitionSummary | null; // COMPETITION only
  durationMin: number | null;
  kcal: number | null;
  notes: string | null;
}

/** Inclusive `YYYY-MM-DD` Polish calendar days the history is limited to (#95). */
export interface SessionDayRange {
  from: string;
  to: string;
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

/** One discipline of a histogram session: its scale and rows (#67). */
export interface SessionBlockInput {
  discipline: Discipline;
  scaleId: string;
  entries: SessionEntryInput[];
}

/** Request body for POST /api/climbing/sessions (histogram or competition format). */
export interface CreateSessionRequest {
  date: string; // full ISO datetime — never zeroed (dates convention)
  discipline?: Discipline; // COMPETITION only
  format: SessionFormat;
  name?: string; // COMPETITION only — required competition name
  blocks?: SessionBlockInput[]; // HISTOGRAM — 1–2, one per discipline
  compConfig?: CompetitionConfig; // COMPETITION
  durationMin?: number;
  kcal?: number;
  notes?: string;
  competitionEntries?: CompetitionEntryInput[]; // COMPETITION
}

/** One discipline block of a saved session, as GET /sessions/:id returns it. */
export interface SessionBlockDetail {
  discipline: Discipline;
  scaleId: string;
  entries: SessionEntryInput[];
}

/** Full detail of one saved session (GET /api/climbing/sessions/:id, #94). */
export interface SessionDetail {
  id: string;
  date: string; // full ISO datetime
  discipline: Discipline | null; // COMPETITION only
  format: SessionFormat;
  name: string | null; // COMPETITION only
  compConfig: CompetitionConfig | null; // COMPETITION only
  durationMin: number | null;
  kcal: number | null;
  notes: string | null;
  blocks: SessionBlockDetail[]; // HISTOGRAM — boulder first
  competitionEntries: CompetitionEntryInput[]; // COMPETITION — by position
}

/** Reads grade scales and creates, edits and deletes climbing sessions. */
@Injectable({ providedIn: 'root' })
export class ClimbingService {
  private readonly http = inject(HttpClient);

  /** The user's grade scales with their ordered rungs. */
  listScales(): Observable<GradeScale[]> {
    return this.http.get<GradeScale[]>('/api/climbing/scales');
  }

  /** Creates a session; resolves to the new session id. */
  createSession(request: CreateSessionRequest): Observable<{ id: string }> {
    return this.http.post<{ id: string }>('/api/climbing/sessions', request);
  }

  /**
   * Full detail of one saved session, for editing it (#94) — a 404 shows the
   * not-found page.
   */
  getSession(id: string): Observable<SessionDetail> {
    return this.http.get<SessionDetail>(`/api/climbing/sessions/${id}`, {
      context: new HttpContext().set(ROUTE_RESOURCE, true),
    });
  }

  /** Replaces a saved session's date, metadata and content (#94). */
  updateSession(
    id: string,
    request: CreateSessionRequest,
  ): Observable<{ id: string }> {
    return this.http.put<{ id: string }>(
      `/api/climbing/sessions/${id}`,
      request,
    );
  }

  /** Deletes a saved session with its ascents or results (#94). */
  deleteSession(id: string): Observable<void> {
    return this.http.delete<void>(`/api/climbing/sessions/${id}`);
  }

  /**
   * One page of session history, newest first (#44). Pass the previous page's
   * `nextCursor` to fetch the next page for infinite scroll; `range` (#95)
   * keeps only sessions dated within those days.
   */
  listSessions(
    cursor?: string | null,
    limit?: number,
    range?: SessionDayRange | null,
  ): Observable<SessionPage> {
    let params = new HttpParams();
    if (cursor) params = params.set('cursor', cursor);
    if (limit) params = params.set('limit', String(limit));
    if (range) params = params.set('from', range.from).set('to', range.to);
    return this.http.get<SessionPage>('/api/climbing/sessions', { params });
  }

  /** Session counts for the header — currently just this year's total. */
  sessionStats(): Observable<{ thisYear: number }> {
    return this.http.get<{ thisYear: number }>('/api/climbing/stats');
  }

  /**
   * Grade progression chart (#51) of one scale per period; without `scaleId`
   * the API picks the default (most used in the last 90 days).
   */
  gradeChart(
    granularity: ChartGranularity,
    scaleId?: string | null,
  ): Observable<GradeChartView> {
    let params = new HttpParams().set('granularity', granularity);
    if (scaleId) params = params.set('scaleId', scaleId);
    return this.http.get<GradeChartView>('/api/climbing/stats/grades', {
      params,
    });
  }
}
