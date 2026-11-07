import { Component, inject, ViewEncapsulation } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import type { GoalView } from '@lifehub/domain';
import { Icon } from '../../shared/icon/icon';
import { GoalTile } from '../goal-tile/goal-tile';
import { GoalsService } from '../goals.service';

/**
 * Dashboard panel: fetches the current year's annual goals and renders one
 * tile each, every tile linking to its goal details (#46). Data loads
 * reactively through an rxResource over `GoalsService.list()`, which lets the
 * API default the year to the current one.
 */
@Component({
  selector: 'lh-goals-panel',
  imports: [GoalTile, RouterLink, ButtonModule, Icon],
  templateUrl: './goals-panel.html',
  styleUrl: './goals-panel.scss',
  encapsulation: ViewEncapsulation.None,
})
export class GoalsPanel {
  private readonly goalsService = inject(GoalsService);

  /** Current-year goals with live state (the GET fires inside an effect). */
  protected readonly goals = rxResource<GoalView[], unknown>({
    stream: () => this.goalsService.list(),
    defaultValue: [],
  });
}
