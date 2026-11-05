import { Route } from '@angular/router';
import { authGuard } from './auth/auth.guard';
import { Home } from './home/home';
import { Shell } from './layout/shell/shell';
import { Login } from './login/login';

export const appRoutes: Route[] = [
  { path: 'login', component: Login },
  {
    // Authenticated area — the Kokpit shell wraps every child page.
    path: '',
    component: Shell,
    canActivate: [authGuard],
    children: [
      { path: '', component: Home },
      {
        // Lazy so the stepper's PrimeNG inputs stay out of the initial bundle.
        path: 'climbing/new',
        loadComponent: () =>
          import('./climbing/session-entry/session-entry').then(
            (m) => m.SessionEntry,
          ),
      },
      {
        // Edit a saved session (#94) — same stepper, prefilled.
        path: 'climbing/sessions/:id/edit',
        loadComponent: () =>
          import('./climbing/session-entry/session-entry').then(
            (m) => m.SessionEntry,
          ),
      },
      {
        // Session history feed with infinite scroll (#44).
        path: 'climbing/history',
        loadComponent: () =>
          import('./climbing/history/history').then((m) => m.History),
      },
      {
        // Grade progression charts (#51); lazy so chart.js stays out of the
        // history bundle.
        path: 'climbing/stats',
        loadComponent: () =>
          import('./climbing/stats/stats').then((m) => m.ClimbingStats),
      },
      {
        // Annual goals management: list with a year switch (#46).
        path: 'goals',
        loadComponent: () =>
          import('./goals/goal-list/goal-list').then((m) => m.GoalList),
      },
      {
        // Create a goal (#46).
        path: 'goals/new',
        loadComponent: () =>
          import('./goals/goal-form/goal-form').then((m) => m.GoalForm),
      },
      {
        // Goal details: progress, contribution history, manual entries (#48).
        path: 'goals/:id',
        loadComponent: () =>
          import('./goals/goal-details/goal-details').then(
            (m) => m.GoalDetails,
          ),
      },
      {
        // Edit a goal (#46) — same form, prefilled.
        path: 'goals/:id/edit',
        loadComponent: () =>
          import('./goals/goal-form/goal-form').then((m) => m.GoalForm),
      },
      {
        // Home-training module (Etap 2, ticket 003/012): routine list.
        path: 'training/routines',
        loadComponent: () =>
          import('./training/routine-list/routine-list').then(
            (m) => m.RoutineList,
          ),
      },
      {
        // Session start for one routine; swaps in the player in place once
        // the session is created (no `GET /sessions/:id` in the contract).
        path: 'training/routines/:id',
        loadComponent: () =>
          import('./training/session-start/session-start').then(
            (m) => m.SessionStart,
          ),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
