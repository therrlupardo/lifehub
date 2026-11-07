import { HttpErrorResponse } from '@angular/common/http';

/**
 * User-facing message of a failed API call: always the plain-Polish
 * `fallback`. The server's own reason (NestJS puts it in `message`, a string
 * or a list of strings) is technical English meant for developers, so it only
 * goes to the console.
 */
export function apiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse) {
    const message: unknown = error.error?.message;
    const reason = Array.isArray(message) ? message.join(' ') : message;
    console.warn(
      `[api] request failed with ${error.status}${typeof reason === 'string' && reason ? `: ${reason}` : ''} — showing "${fallback}"`,
    );
  } else {
    console.warn(`[api] request failed — showing "${fallback}"`, error);
  }
  return fallback;
}
