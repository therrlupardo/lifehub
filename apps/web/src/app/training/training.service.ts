import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import type {
  BodyPart,
  Exercise,
  ExerciseRequest,
  Routine,
  RoutineRequest,
  RoutineItem,
  TrainingStreakView,
  TrainingType,
} from '@lifehub/domain';

/** Optional server-side filters of `listExercises`. */
export interface ExerciseListFilter {
  search?: string;
  bodyPart?: BodyPart | null;
  type?: TrainingType | null;
}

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

  /** Exercises in the library, filtered server-side: `search` by name (case-
   * and diacritics-insensitive), `bodyPart`, and `type` — the routine type
   * they are offered to. Empty filters are left out. */
  listExercises(filter: ExerciseListFilter = {}): Observable<Exercise[]> {
    let params = new HttpParams();
    const search = filter.search?.trim();
    if (search) params = params.set('search', search);
    if (filter.bodyPart) params = params.set('bodyPart', filter.bodyPart);
    if (filter.type) params = params.set('type', filter.type);
    return this.http.get<Exercise[]>('/api/training/exercises', { params });
  }

  /** Adds a custom exercise to the library. */
  createExercise(request: ExerciseRequest): Observable<Exercise> {
    return this.http.post<Exercise>('/api/training/exercises', request);
  }

  /** Patches an exercise's name, description and/or help link. */
  updateExercise(
    id: string,
    request: Partial<ExerciseRequest>,
  ): Observable<Exercise> {
    return this.http.patch<Exercise>(`/api/training/exercises/${id}`, request);
  }

  /** Creates a routine owned by the current user. */
  createRoutine(request: RoutineRequest): Observable<RoutineDto> {
    return this.http.post<RoutineDto>('/api/training/routines', request);
  }

  /** Replaces a routine's name, type and ordered items. */
  replaceRoutine(id: string, request: RoutineRequest): Observable<RoutineDto> {
    return this.http.put<RoutineDto>(`/api/training/routines/${id}`, request);
  }

  /** Deletes a routine (the API archives it when it already has sessions). */
  deleteRoutine(id: string): Observable<void> {
    return this.http.delete<void>(`/api/training/routines/${id}`);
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

  /** The live home-training streak: a day counts once any training was fully completed. */
  streak(): Observable<TrainingStreakView> {
    return this.http.get<TrainingStreakView>('/api/training/streak');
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
