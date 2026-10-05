import { Pipe, PipeTransform } from '@angular/core';
import type { GoalSourceKey } from '@lifehub/domain';
import { GOAL_SOURCE_LABELS } from './goal-labels';

/**
 * Polish label of a goal's contribution source, e.g. `"Przejścia"`.
 *
 * Usage: `{{ goal.sourceKey | goalSourceLabel }}`.
 */
@Pipe({ name: 'goalSourceLabel' })
export class GoalSourceLabelPipe implements PipeTransform {
  transform(sourceKey: GoalSourceKey): string {
    return GOAL_SOURCE_LABELS[sourceKey];
  }
}
