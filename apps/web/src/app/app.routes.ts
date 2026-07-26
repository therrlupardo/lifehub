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
        // Session history feed with infinite scroll (#44).
        path: 'climbing/history',
        loadComponent: () =>
          import('./climbing/history/history').then((m) => m.History),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
