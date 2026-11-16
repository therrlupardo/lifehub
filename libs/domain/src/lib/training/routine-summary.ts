import { countWithNoun, type PolishNounForms } from '../polish-plural';
import type { RoutineItem } from './types';

/** The dose fields a routine summary is computed from. */
export type RoutineItemDose = Pick<
  RoutineItem,
  'sets' | 'durationS' | 'reps' | 'restS'
>;

/** Seconds attributed to a single rep — only used to ESTIMATE total time; the
 * player never auto-completes a rep-based set from this. */
const SEC_PER_REP = 3;

/** Counts behind the summary line, e.g. "6 ćwiczeń, 10 serii, ~10 minut". */
export interface RoutineSummary {
  exerciseCount: number;
  setCount: number;
  /** Whole-minute estimate, rounded up so a routine never reads as "~0 min". */
  minutes: number;
}

/** Seconds for one set of an item (timed duration, or the rep estimate). */
function setSeconds(item: RoutineItemDose): number {
  return item.durationS ?? (item.reps ?? 0) * SEC_PER_REP;
}

/**
 * Summarises a routine's items for display: exercise count, total sets, and an
 * estimated duration — sum over items of `sets * (durationS or rep estimate)
 * + rest between sets` (no rest after the very last set overall, mirroring the
 * player's step builder, but that's a small enough over-estimate to ignore here).
 * Shared by the web screens and the reminder push body (ticket 006).
 */
export function routineSummary(
  items: readonly RoutineItemDose[],
): RoutineSummary {
  const exerciseCount = items.length;
  const setCount = items.reduce((sum, item) => sum + item.sets, 0);
  const totalSeconds = items.reduce(
    (sum, item) => sum + item.sets * (setSeconds(item) + item.restS),
    0,
  );
  const minutes = Math.max(1, Math.round(totalSeconds / 60));
  return { exerciseCount, setCount, minutes };
}

// region Polish wording

const EXERCISE_FORMS: PolishNounForms = {
  one: 'ćwiczenie',
  few: 'ćwiczenia',
  many: 'ćwiczeń',
};
const SET_FORMS: PolishNounForms = {
  one: 'seria',
  few: 'serie',
  many: 'serii',
};
const MINUTE_FORMS: PolishNounForms = {
  one: 'minuta',
  few: 'minuty',
  many: 'minut',
};

/** Summary line of a routine, e.g. "6 ćwiczeń, 10 serii, ~10 minut". */
export function formatRoutineSummary(summary: RoutineSummary): string {
  return [
    countWithNoun(summary.exerciseCount, EXERCISE_FORMS),
    countWithNoun(summary.setCount, SET_FORMS),
    `~${countWithNoun(summary.minutes, MINUTE_FORMS)}`,
  ].join(', ');
}

// endregion
