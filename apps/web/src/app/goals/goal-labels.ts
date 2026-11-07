import type { GoalEditability, GoalSourceKey } from '@lifehub/domain';

// Polish UI labels shared by the goal list, form and dashboard (#46).

/** Polish name of every contribution source (CONTEXT.md → "Źródło wkładu"). */
export const GOAL_SOURCE_LABELS: Record<GoalSourceKey, string> = {
  'climbing.sessions': 'Sesje wspinaczkowe',
  'climbing.ascents': 'Przejścia',
  'climbing.maxGrade': 'Najtrudniejszy stopień',
  manual: 'Inne cele',
  'training.qualifiedDays': 'Frekwencja treningu',
};

/**
 * Status note for a goal that is no longer fully editable, or `null` while it
 * is `OPEN` (CONTEXT.md → "Okno uzupełnień", "Zamrożenie").
 */
export function goalEditabilityNote(
  editability: GoalEditability,
  year: number,
): string | null {
  switch (editability) {
    case 'GRACE':
      return `Okno uzupełnień do 31.01.${year + 1}`;
    case 'FROZEN':
      return 'Zamrożony';
    case 'OPEN':
      return null;
  }
}
