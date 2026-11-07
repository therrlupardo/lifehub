import type { GoalEditability } from './editability';
import type { Comparator, GoalShape, GoalState } from './types';

// Wire contract of the goals API (#46–#49), shared by the API and the web app.
// Dates travel as ISO strings.

/** Contribution sources a goal can be built on (CONTEXT.md → "Źródło wkładu"). */
export type GoalSourceKey =
  | 'manual'
  | 'climbing.sessions'
  | 'climbing.ascents'
  | 'climbing.maxGrade'
  | 'training.qualifiedDays';

/**
 * How the target is resolved. `CALENDAR` = `targetFactor` × the source's
 * calendar days, rounded up to whole days (`calendarTarget`) and recomputed
 * on every read — offered for `training.qualifiedDays` (attendance: 95% of the
 * 365 days of the goal year = 347 days, 366 in a leap year, ticket 003);
 * `FIXED` elsewhere.
 */
export type GoalTargetKind = 'FIXED' | 'CALENDAR';

/** The editable-at-creation definition of an annual goal. */
export interface GoalDefinition {
  name: string;
  year: number;
  sourceKey: GoalSourceKey;
  /**
   * Source filters: `discipline`, `minGradeId` (ascents), `scaleId` (maxGrade),
   * `type` (training, a `TrainingType`; omitted = every training type).
   */
  params: Record<string, unknown>;
  shape: GoalShape;
  comparator: Comparator;
  targetKind: GoalTargetKind;
  /** Set for `FIXED`. For `climbing.maxGrade` it is a grade `rank` on `params.scaleId`. */
  targetValue: number | null;
  /** Set for `CALENDAR`: a share in (0, 1], e.g. `0.95`. */
  targetFactor: number | null;
}

/**
 * Human labels replacing raw numbers where the number is a grade rank
 * (`climbing.maxGrade`). `null` for every other source.
 */
export interface GoalDisplay {
  /** Grade label of the target rank, e.g. "7a". */
  target: string;
  /** Grade label of the best contribution, or `null` when none yet. */
  current: string | null;
}

/** A goal as returned by `GET /api/goals` and `GET /api/goals/:id`. */
export interface GoalView extends GoalDefinition {
  id: string;
  editability: GoalEditability;
  state: GoalState;
  display: GoalDisplay | null;
}

/** `POST /api/goals` body. `year` must be the current or the next year. */
export type CreateGoalRequest = Omit<
  GoalDefinition,
  'params' | 'targetValue' | 'targetFactor'
> & {
  params?: Record<string, unknown>;
  targetValue?: number;
  targetFactor?: number;
};

/**
 * `PATCH /api/goals/:id` body — only allowed while the goal is `OPEN`.
 * Source and year are the goal's identity and never change.
 */
export interface UpdateGoalRequest {
  name?: string;
  params?: Record<string, unknown>;
  shape?: GoalShape;
  comparator?: Comparator;
  /** Only on `FIXED` goals. */
  targetValue?: number;
  /** Only on `CALENDAR` goals, in (0, 1]. */
  targetFactor?: number;
}

/** One contribution in a goal's history (`GET /api/goals/:id/contributions`). */
export interface ContributionView {
  ref: string;
  eventDate: string;
  value: number;
  kind: 'auto' | 'manual';
  /** Grade label for `climbing.maxGrade` contributions, otherwise `null`. */
  label: string | null;
  /** Climbing session the contribution came from (auto only), otherwise `null`. */
  sessionId: string | null;
}

/** A manual entry (`GET /api/goals/:id/entries`). */
export interface ManualEntryView {
  id: string;
  eventDate: string;
  value: number;
  note: string | null;
}

/**
 * `POST` / `PATCH /api/goals/:id/entries[/:entryId]` body. `eventDate` must
 * fall in the goal's year (Polish time), `value` finite and non-zero, `note`
 * at most 500 characters. Allowed while the goal is `OPEN` or `GRACE`.
 */
export interface ManualEntryRequest {
  eventDate: string;
  value: number;
  note?: string | null;
}
