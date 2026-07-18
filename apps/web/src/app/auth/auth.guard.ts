import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from './auth.service';

/**
 * Gate protected routes. Uses the cached session state when available,
 * otherwise validates the cookie against the API before deciding; an
 * unauthenticated visitor is redirected to /login.
 */
export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (auth.authenticated()) {
    return true;
  }
  return auth
    .checkSession()
    .pipe(map((ok) => (ok ? true : router.parseUrl('/login'))));
};
