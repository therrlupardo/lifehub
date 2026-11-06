import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { catchError, map, Observable, of, tap, throwError } from 'rxjs';

interface SessionResponse {
  authenticated: boolean;
}

/**
 * Single-user session state on the client. The session itself lives in an
 * httpOnly cookie (invisible to JS); this service tracks the derived boolean
 * and drives login/logout against the API.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly _authenticated = signal(false);

  /** Whether the app is currently unlocked. */
  readonly authenticated = this._authenticated.asReadonly();

  /** Ask the API whether the current cookie is a valid session. */
  checkSession(): Observable<boolean> {
    return this.http.get<SessionResponse>('/api/auth/session').pipe(
      map((r) => r.authenticated),
      tap((ok) => this._authenticated.set(ok)),
      catchError(() => {
        this._authenticated.set(false);
        return of(false);
      }),
    );
  }

  /**
   * Exchange the password for a session cookie. Resolves to success; any
   * failure other than a rejected password (401) is re-thrown, so it isn't
   * mistaken for a wrong password.
   */
  login(password: string): Observable<boolean> {
    return this.http
      .post<SessionResponse>('/api/auth/login', { password })
      .pipe(
        map((r) => r.authenticated),
        tap((ok) => this._authenticated.set(ok)),
        catchError((error: unknown) => {
          this._authenticated.set(false);
          return error instanceof HttpErrorResponse && error.status === 401
            ? of(false)
            : throwError(() => error);
        }),
      );
  }

  /**
   * Forget the session client-side after the API rejected the cookie (401) —
   * the cookie is already invalid, so there is nothing to call.
   */
  expire(): void {
    this._authenticated.set(false);
  }

  /** Clear the session cookie and lock the app. */
  logout(): Observable<void> {
    return this.http.post<void>('/api/auth/logout', {}).pipe(
      map(() => undefined),
      tap(() => this._authenticated.set(false)),
      catchError(() => {
        this._authenticated.set(false);
        return of(undefined);
      }),
    );
  }
}
