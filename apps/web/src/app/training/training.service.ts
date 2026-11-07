import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import type {
  Exercise,
  Routine,
  RoutineItem,
  TrainingStreakView,
  TrainingType,
} from '@lifehub/domain';

/** One dose of an exercise inside a routine, enriched with the exercise itself
 * (the API joins it server-side so the client never needs to look it up). */
export interface RoutineItemDto extends Omit<RoutineItem, 'exerciseId'> {
  exercise: Exercise;
}

/** A routine with its items ordered and each carrying its exercise inline. */
export interface RoutineDto extends Omit<Routine, 'items'> {
  items: RoutineItemDto[];
}

/** Wire shape of a training session — `startedAt` is an ISO string on the wire. */
interface SessionResponse {
  id: string;
  routineId: string;
  startedAt: string;
  itemsDone: string[];
  notes: string | null;
  complete: boolean;
}

/** A training session with `startedAt` parsed to a real Date (dates convention)
 * and `complete` as recomputed server-side. */
export interface TrainingSessionDto {
  id: string;
  routineId: string;
  startedAt: Date;
  itemsDone: string[];
  notes: string | null;
  complete: boolean;
}

export interface StartSessionRequest {
  routineId: string;
  startedAt: Date;
}

export interface UpdateSessionRequest {
  itemsDone?: string[];
  notes?: string;
}

function parseSession(res: SessionResponse): TrainingSessionDto {
  return { ...res, startedAt: new Date(res.startedAt) };
}

/** Reads routines/exercises and manages training sessions against the API. */
@Injectable({ providedIn: 'root' })
export class TrainingService {
  private readonly http = inject(HttpClient);

  /** All exercises in the library. */
  listExercises(): Observable<Exercise[]> {
    return this.http.get<Exercise[]>('/api/training/exercises');
  }

  /** All routines, each with its ordered, exercise-enriched items. */
  listRoutines(): Observable<RoutineDto[]> {
    return this.http.get<RoutineDto[]>('/api/training/routines');
  }

  /** A single routine by id, same enriched shape as `listRoutines`. */
  getRoutine(id: string): Observable<RoutineDto> {
    return this.http.get<RoutineDto>(`/api/training/routines/${id}`);
  }

  /** Starts a new session for a routine at the given moment. */
  startSession(request: StartSessionRequest): Observable<TrainingSessionDto> {
    return this.http
      .post<SessionResponse>('/api/training/sessions', {
        routineId: request.routineId,
        startedAt: request.startedAt.toISOString(),
      })
      .pipe(map(parseSession));
  }

  /** The live streak of a training type plus its attendance in the current year. */
  streak(type: TrainingType): Observable<TrainingStreakView> {
    return this.http.get<TrainingStreakView>('/api/training/streak', {
      params: new HttpParams().set('type', type),
    });
  }

  /** Patches a session's check-offs and/or notes; `complete` is recomputed server-side. */
  updateSession(
    id: string,
    request: UpdateSessionRequest,
  ): Observable<TrainingSessionDto> {
    return this.http
      .patch<SessionResponse>(`/api/training/sessions/${id}`, request)
      .pipe(map(parseSession));
  }
}
