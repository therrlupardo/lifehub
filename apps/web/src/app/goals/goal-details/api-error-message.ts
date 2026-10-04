import { HttpErrorResponse } from '@angular/common/http';

/**
 * User-facing message of a failed goals API call. Validation (400) and
 * conflict (409) responses carry the server's own reason (NestJS puts it in
 * `message`, a string or a list of strings); anything else falls back to
 * `fallback`.
 */
export function apiErrorMessage(error: unknown, fallback: string): string {
  if (
    error instanceof HttpErrorResponse &&
    (error.status === 400 || error.status === 409)
  ) {
    const message: unknown = error.error?.message;
    if (Array.isArray(message) && message.length) return message.join(' ');
    if (typeof message === 'string' && message) return message;
  }
  return fallback;
}
