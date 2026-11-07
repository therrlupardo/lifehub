import type { TrainingType } from '@lifehub/domain';

// The summary line itself (`routineSummary` / `formatRoutineSummary`) lives in
// `@lifehub/domain` — the reminder push body reuses it (ticket 006).

/** Polish name of each training type. */
export const TRAINING_TYPE_LABEL: Record<TrainingType, string> = {
  stretching: 'Rozciąganie',
  strength: 'Siła',
  hangboard: 'Chwytotablica',
};
