import type { RoutineItemDto } from './training.service';

/** Seconds attributed to a single rep — only used to ESTIMATE total time; the
 * player never auto-completes a rep-based set from this. */
const SEC_PER_REP = 3;

/** Card/summary line: "N exercises · M sets · ~X min". */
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
