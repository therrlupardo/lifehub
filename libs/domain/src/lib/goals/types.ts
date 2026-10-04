/** Goal shape — exactly two (ticket 001). */
export type GoalShape = 'CUMULATIVE' | 'THRESHOLD';

/** Comparison direction against the target. */
export type Comparator = 'GTE' | 'LTE';

/**
 * Normalized tuple emitted by a source strategy. `eventDate` is the full,
 * timezone-aware moment the contribution happened — it decides which calendar
 * year the contribution belongs to.
 */
export interface Contribution {
  eventDate: Date;
  value: number;
  ref: string;
  /** Climbing session the contribution came from, when the source is session-based. */
  sessionId?: string;
}

/** Engine input — `target` is already resolved to a number. */
export interface GoalStateInput {
  shape: GoalShape;
  comparator: Comparator;
  target: number;
  contributions: Contribution[];
  year: number;
  /** "Now" for pace and freeze. */
  asOf: Date;
}

/** Pace (CUMULATIVE only): progress so far vs. the linearly expected value. */
export interface Pace {
  asOf: Date;
  currentToDate: number;
  expected: number;
  delta: number;
}

/** Computed goal state. */
export interface GoalState {
  target: number;
  /** CUMULATIVE: annual sum. THRESHOLD: best contribution, or `null` when none. */
  current: number | null;
  achieved: boolean;
  /** `null` for THRESHOLD (pace is meaningless there). */
  pace: Pace | null;
}
