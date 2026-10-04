import { DecimalPipe } from '@angular/common';
import { Component, computed, input, ViewEncapsulation } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ContributionView } from '@lifehub/domain';
import { groupContributionsByDay } from './goal-dates';

/**
 * A goal's contribution history (#48), grouped by Polish calendar day, newest
 * first. Grade contributions show their label instead of the raw rank, and an
 * automatic contribution links to the climbing session it came from.
 */
@Component({
  selector: 'lh-goal-contributions',
  imports: [DecimalPipe, RouterLink],
  templateUrl: './goal-contributions.html',
  styleUrl: './goal-contributions.scss',
  encapsulation: ViewEncapsulation.None,
})
export class GoalContributions {
  readonly contributions = input.required<readonly ContributionView[]>();

  protected readonly days = computed(() =>
    groupContributionsByDay(this.contributions()),
  );
}
