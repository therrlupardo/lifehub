import { Pipe, PipeTransform } from '@angular/core';
import type { GoalSourceKey } from '@lifehub/domain';

/** Polish UI names of the contribution sources (CONTEXT.md → "Źródło wkładu"). */
const GOAL_SOURCE_LABEL: Record<GoalSourceKey, string> = {
  manual: 'Wpisy ręczne',
  'climbing.sessions': 'Sesje wspinaczkowe',
  'climbing.ascents': 'Przejścia',
  'climbing.maxGrade': 'Najtrudniejszy stopień',
};

/**
 * Polish label of a goal's contribution source, e.g. `"Przejścia"`.
 *
 * Usage: `{{ goal.sourceKey | goalSourceLabel }}`.
 */
@Pipe({ name: 'goalSourceLabel' })
export class GoalSourceLabelPipe implements PipeTransform {
  transform(sourceKey: GoalSourceKey): string {
    return GOAL_SOURCE_LABEL[sourceKey];
  }
}
