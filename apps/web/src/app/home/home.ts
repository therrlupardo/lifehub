import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { GoalsPanel } from '../goals/goals-panel/goals-panel';

/** Dashboard ("Kokpit") landing page. Goals live at the top (see #14). */
@Component({
  selector: 'lh-home',
  imports: [ButtonModule, RouterLink, GoalsPanel],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {}
