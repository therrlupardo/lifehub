import { Route } from '@angular/router';
import { authGuard } from './auth/auth.guard';
import { Home } from './home/home';
import { Login } from './login/login';

export const appRoutes: Route[] = [
  { path: 'login', component: Login },
  { path: '', canActivate: [authGuard], component: Home },
  { path: '**', redirectTo: '' },
];
