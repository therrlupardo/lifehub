import { Route } from '@angular/router';
import { authGuard } from './auth/auth.guard';
import { Home } from './home/home';
import { Login } from './login/login';

export const appRoutes: Route[] = [
  { path: 'login', component: Login },
  { path: '', canActivate: [authGuard], component: Home },
  {
    // Lazy-loaded so the stepper's PrimeNG inputs stay out of the initial bundle.
    path: 'climbing/new',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./climbing/session-entry/session-entry').then(
        (m) => m.SessionEntry,
      ),
  },
  { path: '**', redirectTo: '' },
];
