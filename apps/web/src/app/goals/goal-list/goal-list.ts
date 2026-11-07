import {
  Component,
  computed,
  inject,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { creatableGoalYears, goalYearOf, type GoalView } from '@lifehub/domain';
import { ButtonModule } from 'primeng/button';
import { Icon } from '../../shared/icon/icon';
import { GOAL_SOURCE_LABELS, goalEditabilityNote } from '../goal-labels';
import { GoalProgressPipe } from '../goal-progress';
import { GoalsService } from '../goals.service';

/**
 * Annual goals of one year (#46): a prev/next year switch (defaulting to the
 * current year, capped at the next one), one row per goal with its source,
 * progress and editability status, each linking to the goal details. "Dodaj
 * cel" shows only for a year a goal may still be created for.
 */
@Component({
  selector: 'lh-goal-list',
  imports: [RouterLink, ButtonModule, GoalProgressPipe, Icon],
  templateUrl: './goal-list.html',
  styleUrl: './goal-list.scss',
  encapsulation: ViewEncapsulation.None,
})
export class GoalList {
  private readonly goalsService = inject(GoalsService);
  private readonly now = new Date();

  // region year switch
  private readonly currentYear = goalYearOf(this.now);
  /** Newest year that can be browsed — the next one, where goals may be planned. */
  private readonly maxYear = this.currentYear + 1;

  protected readonly year = signal(this.currentYear);
  protected readonly canGoNext = computed(() => this.year() < this.maxYear);
  protected readonly canCreate = computed(() =>
    creatableGoalYears(this.now).includes(this.year()),
  );

  protected previousYear(): void {
    this.year.update((year) => year - 1);
  }

  protected nextYear(): void {
    if (this.canGoNext()) this.year.update((year) => year + 1);
  }
  // endregion

  // region data
  /** Goals of the selected year; refetched whenever the year changes. */
  protected readonly goals = rxResource<GoalView[], number>({
    params: () => this.year(),
    stream: ({ params }) => this.goalsService.list(params),
    defaultValue: [],
  });

  protected readonly sourceLabels = GOAL_SOURCE_LABELS;

  protected editabilityNote(goal: GoalView): string | null {
    return goalEditabilityNote(goal.editability, goal.year);
  }
  // endregion
}
