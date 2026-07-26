import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

/** Boulder or rope — mirrors the API `Discipline` enum. */
export type Discipline = 'BOULDER' | 'ROPE';

/** Only histogram sessions are entered here; competitions are a separate flow (#19). */
export type SessionFormat = 'HISTOGRAM';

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

/** Request body for POST /api/climbing/sessions (histogram format). */
export interface CreateSessionRequest {
  date: string; // full ISO datetime — never zeroed (dates convention)
  discipline?: Discipline;
  format: SessionFormat;
  scaleId?: string;
  durationMin?: number;
  kcal?: number;
  notes?: string;
  entries?: SessionEntryInput[];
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
}
