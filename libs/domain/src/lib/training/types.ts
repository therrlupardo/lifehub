import type { BodyPart } from './body-parts';

/**
 * Home-training module — broader than stretching (ticket 003). A training carries
 * a `type`; goal strategies are parameterised by it, so a goal can measure the
 * frequency streak on stretching alone (`training.qualifiedDays {type}`) or count
 * sessions (`training.sessions {type}`).
 */
export type TrainingType = 'stretching' | 'strength' | 'hangboard';

/** Every training type, in display order. */
export const TRAINING_TYPES: readonly TrainingType[] = [
  'stretching',
  'strength',
  'hangboard',
];

/** Narrows an untrusted value (query string, goal params) to a `TrainingType`. */
export function isTrainingType(value: unknown): value is TrainingType {
  return TRAINING_TYPES.includes(value as TrainingType);
}

/**
 * Pure content — no execution parameters (ticket 003). The "dose" (duration,
 * reps, sets, rest) lives on the routine item, not here: the same plank is 45 s
 * in one routine and 90 s in another.
 */
export interface Exercise {
  id: string;
  name: string;
  description: string;
  /** Body parts it works or stretches (filter of the exercise picker). */
  bodyParts: BodyPart[];
  /** Routine types it belongs to — the picker offers it only to those. */
  trainingTypes: TrainingType[];
  /** Optional external page explaining how to do the exercise. */
  helpUrl: string | null;
}

/** Whether an exercise belongs in a routine of `type`. */
export function isExerciseForTrainingType(
  exercise: Pick<Exercise, 'trainingTypes'>,
  type: TrainingType,
): boolean {
  return exercise.trainingTypes.includes(type);
}

/**
 * A dose of one exercise inside a routine. `durationS` XOR `reps` — an item is
 * either timed or rep-based, never both (exactly one is non-null).
 */
export interface RoutineItem {
  id: string;
  exerciseId: string;
  /** Position within the routine, 0-based. */
  order: number;
  sets: number;
  /** Timed item: seconds per set. Null when the item is rep-based. */
  durationS: number | null;
  /** Rep-based item: reps per set. Null when the item is timed. */
  reps: number | null;
  /** Rest between sets, seconds. */
  restS: number;
  /** Optional load; may be negative (assisted / de-loaded). */
  loadKg: number | null;
}

/** Reusable template: an ordered list of items with one training type. */
export interface Routine {
  id: string;
  name: string;
  type: TrainingType;
  items: RoutineItem[];
}

/**
 * A performed routine. Items are referenced by id, not copied (ticket 003); the
 * API snapshots the routine's item ids at session start (`plannedItemIds`) and
 * judges completeness against that plan, so editing the routine later never
 * flips an old session. The qualified DAY is the calendar date of `startedAt`.
 */
export interface TrainingSession {
  id: string;
  routineId: string;
  /**
   * Start moment; its DATE (not end) decides the qualified day. Full,
   * timezone-aware Date — never a string, never zeroed to midnight.
   */
  startedAt: Date;
  /** Ids of the RoutineItems checked off. */
  itemsDone: string[];
  notes: string | null;
}

/**
 * A session is "complete" when every routine item is checked off — a derived
 * property, not a stored flag (ticket 003). Binary rule: a partial session does
 * not qualify the day. An empty routine can never be complete.
 */
export function isSessionComplete(
  session: Pick<TrainingSession, 'itemsDone'>,
  routine: Pick<Routine, 'items'>,
): boolean {
  if (routine.items.length === 0) {
    return false;
  }
  const done = new Set(session.itemsDone);
  return routine.items.every((item) => done.has(item.id));
}

/**
 * `isSessionComplete` of a stored session, judged against the routine item ids
 * snapshotted when it started (`plannedItemIds`) — not the routine's current
 * items, so editing the routine later never rewrites history.
 */
export function isPlannedSessionComplete(session: {
  itemsDone: readonly string[];
  plannedItemIds: readonly string[];
}): boolean {
  if (session.plannedItemIds.length === 0) {
    return false;
  }
  const done = new Set(session.itemsDone);
  return session.plannedItemIds.every((id) => done.has(id));
}
