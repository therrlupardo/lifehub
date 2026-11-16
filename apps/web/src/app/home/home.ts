import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DayPlanTile } from '../day-plan/day-plan-tile/day-plan-tile';
import { EveningPlanningBanner } from '../day-plan/evening-planning-banner/evening-planning-banner';
import { GoalsPanel } from '../goals/goals-panel/goals-panel';
import { StreakTile } from '../training/streak-tile/streak-tile';

/**
 * Dashboard ("Kokpit") landing page. Today's Plan dnia comes first (#122) with
 * the Wieczorne planowanie banner, then goals (see #14) and daily habits (the
 * live home-training streak, #19).
 */
@Component({
  selector: 'lh-home',
  imports: [
    DayPlanTile,
    EveningPlanningBanner,
    GoalsPanel,
    RouterLink,
    StreakTile,
  ],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {}
