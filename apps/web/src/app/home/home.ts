import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GoalsPanel } from '../goals/goals-panel/goals-panel';
import { StreakTile } from '../training/streak-tile/streak-tile';

/**
 * Dashboard ("Kokpit") landing page. Goals live at the top (see #14), daily
 * habits (the live home-training streak, #19) below them.
 */
@Component({
  selector: 'lh-home',
  imports: [GoalsPanel, RouterLink, StreakTile],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {}
