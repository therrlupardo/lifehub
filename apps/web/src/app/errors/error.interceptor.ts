import {
  HttpContextToken,
  HttpErrorResponse,
  HttpInterceptorFn,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { ErrorNotifier } from './error-notifier';

/**
 * Marks a request that loads the resource a route is about (`/goals/:id`, a
 * session being edit…): its 404 means the page itself doesn't exist, so the
 * interceptor shows the not-found page. Other 404s stay with the caller.
 */
export const ROUTE_RESOURCE = new HttpContextToken<boolean>(() => false);

/** Auth endpoints answer 401 by design (wrong password, no session yet). */
const AUTH_API = '/api/auth/';

/**
 * Whether the interceptor already told the user about this failure, so a
 * component should not toast it a second time (it may still show its own
 * inline state).
 */
export function isHandledGlobally(error: unknown): boolean {
  if (!(error instanceof HttpErrorResponse)) return false;
  return (
    error.status === 0 ||
    error.status === 401 ||
    error.status === 403 ||
    error.status >= 500
  );
}

/**
 * Global HTTP error handling (#93): a failed API call never ends silently.
 * The error is always re-thrown, so components keep their own error states;
 * 400/422 (form validation) and plain 404s are left entirely to them.
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const auth = inject(AuthService);
  const notifier = inject(ErrorNotifier);

  return next(req).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse)) return throwError(() => error);
      switch (error.status) {
        case 0:
          console.warn(
            `[errors] ${req.method} ${req.url}: no connection`,
            error,
          );
          notifier.connectionLost();
          break;
        case 401:
          if (!req.url.startsWith(AUTH_API)) {
            auth.expire();
            // Keep the first returnUrl when several calls fail at once.
            if (!router.url.startsWith('/login')) {
              void router.navigate(['/login'], {
                queryParams: { returnUrl: router.url },
              });
            }
          }
          break;
        case 403:
          console.warn(`[errors] ${req.method} ${req.url}: forbidden`, error);
          void router.navigate(['/access-denied'], {
            skipLocationChange: true,
          });
          break;
        case 404:
          if (req.context.get(ROUTE_RESOURCE)) {
            void router.navigate(['/not-found'], { skipLocationChange: true });
          }
          break;
        default:
          if (error.status >= 500) {
            console.warn(
              `[errors] ${req.method} ${req.url}: server error ${error.status}`,
              error,
            );
            notifier.serverError();
          }
      }
      return throwError(() => error);
    }),
  );
};
