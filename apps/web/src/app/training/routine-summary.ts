import type { TrainingType } from '@lifehub/domain';
import type { RoutineItemDto } from './training.service';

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
function setSeconds(item: RoutineItemDto): number {
  return item.durationS ?? (item.reps ?? 0) * SEC_PER_REP;
}

/**
 * Summarises a routine's items for display: exercise count, total sets, and an
 * estimated duration — sum over items of `sets * (durationS or rep estimate)
 * + rest between sets` (no rest after the very last set overall, mirroring the
 * player's step builder, but that's a small enough over-estimate to ignore here).
 */
export function routineSummary(items: RoutineItemDto[]): RoutineSummary {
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

/** Polish name of each training type. */
export const TRAINING_TYPE_LABEL: Record<TrainingType, string> = {
  stretching: 'Rozciąganie',
  strength: 'Siła',
  hangboard: 'Hangboard',
};

const POLISH_PLURAL = new Intl.PluralRules('pl-PL');

/** Polish noun forms for 1, for 2–4 (and 22–24…), and for the rest. */
interface PolishNounForms {
  one: string;
  few: string;
  many: string;
}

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

/** `count` followed by its correctly declined Polish noun, e.g. "2 serie". */
function countWithNoun(count: number, forms: PolishNounForms): string {
  switch (POLISH_PLURAL.select(count)) {
    case 'one':
      return `${count} ${forms.one}`;
    case 'few':
      return `${count} ${forms.few}`;
    default:
      return `${count} ${forms.many}`;
  }
}

/** Summary line of a routine, e.g. "6 ćwiczeń, 10 serii, ~10 minut". */
export function formatRoutineSummary(summary: RoutineSummary): string {
  return [
    countWithNoun(summary.exerciseCount, EXERCISE_FORMS),
    countWithNoun(summary.setCount, SET_FORMS),
    `~${countWithNoun(summary.minutes, MINUTE_FORMS)}`,
  ].join(', ');
}

// endregion
