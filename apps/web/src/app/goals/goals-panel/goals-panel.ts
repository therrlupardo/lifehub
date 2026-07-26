import { httpResource } from '@angular/common/http';
import { Component, ViewEncapsulation } from '@angular/core';
import { GoalTile } from '../goal-tile/goal-tile';
import { GoalWithState } from '../goals';

/**
 * Dashboard panel: fetches the annual goals and renders one tile each. This is
 * the goal backbone's first visible payoff — cumulative state read live from
 * the engine (#14). Data loads reactively through an httpResource.
 */
@Component({
  selector: 'lh-goals-panel',
  imports: [GoalTile],
  templateUrl: './goals-panel.html',
  styleUrl: './goals-panel.scss',
  encapsulation: ViewEncapsulation.None,
})
export class GoalsPanel {
  /** Annual goals with live state (GET fires inside an effect). */
  protected readonly goals = httpResource<GoalWithState[]>(() => '/api/goals', {
    defaultValue: [],
  });
}
