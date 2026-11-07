import type { BodyPart } from './body-parts';
import type { RoutineItem, Routine, TrainingType } from './types';

// Wire contract of routine / exercise editing, shared by the API (validation)
// and the web editor (form limits), so both enforce the same bounds.

/**
 * One item of a routine create / replace request. `id` is set for an item that
 * already exists in the routine (it keeps its id, so sessions that checked it
 * off still match) and omitted for a new one. Exactly one of `durationS` /
 * `reps` is non-null. Position is the item's index in `items`.
 */
export interface RoutineItemRequest extends Pick<
  RoutineItem,
  'exerciseId' | 'sets' | 'durationS' | 'reps' | 'restS' | 'loadKg'
> {
  id?: string;
}

/** `POST /api/training/routines` and `PUT /api/training/routines/:id`. */
export interface RoutineRequest extends Pick<Routine, 'name' | 'type'> {
  items: RoutineItemRequest[];
}

/**
 * `POST /api/training/exercises` (all fields) and
 * `PATCH /api/training/exercises/:id` (any subset). Empty `description` /
 * `helpUrl` are stored as "no description" / `null`. `trainingTypes` needs at
 * least one type (an exercise of no type is offered to no routine);
 * `bodyParts` may be empty.
 */
export interface ExerciseRequest {
  name: string;
  description?: string;
  helpUrl?: string | null;
  trainingTypes: TrainingType[];
  bodyParts?: BodyPart[];
}

/** Inclusive bounds of the editable routine and exercise fields. */
export const ROUTINE_LIMITS = {
  nameLength: 100,
  items: 50,
  sets: { min: 1, max: 50 },
  durationS: { min: 1, max: 3600 },
  reps: { min: 1, max: 1000 },
  restS: { min: 0, max: 3600 },
  loadKg: { min: -500, max: 500 },
  descriptionLength: 5000,
  helpUrlLength: 2000,
} as const;

/** Whether `value` is an absolute http(s) URL — the only links the help view opens. */
export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    // Not parseable as a URL at all — a validation outcome, not a failure.
    return false;
  }
}
