import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { catchError, map, Observable, of, tap } from 'rxjs';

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

  /** Exchange the password for a session cookie. Resolves to success. */
  login(password: string): Observable<boolean> {
    return this.http
      .post<SessionResponse>('/api/auth/login', { password })
      .pipe(
        map((r) => r.authenticated),
        tap((ok) => this._authenticated.set(ok)),
        catchError(() => {
          this._authenticated.set(false);
          return of(false);
        }),
      );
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
