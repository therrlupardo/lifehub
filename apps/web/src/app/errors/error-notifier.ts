import { inject, Injectable } from '@angular/core';
import { MessageService } from 'primeng/api';

/** How long the same message is suppressed after it was shown (ms). */
const REPEAT_WINDOW_MS = 4000;

/**
 * The one place that turns a failure into an error toast (#93). A burst of
 * failing requests (e.g. the API container is down and a screen fires three
 * calls) shows a single toast instead of a stack of identical ones.
 */
@Injectable({ providedIn: 'root' })
export class ErrorNotifier {
  private readonly messages = inject(MessageService);
  private readonly lastShown = new Map<string, number>();

  /** The device can't reach the server at all (offline, API down). */
  connectionLost(): void {
    this.error(
      'Brak połączenia',
      'Nie można połączyć się z serwerem. Sprawdź połączenie i spróbuj ponownie.',
    );
  }

  /** The server answered with a 5xx. */
  serverError(): void {
    this.error(
      'Błąd serwera',
      'Coś poszło nie tak po stronie serwera. Spróbuj ponownie za chwilę.',
    );
  }

  /** A failed action with its own user-facing description. */
  error(summary: string, detail: string): void {
    const key = `${summary}|${detail}`;
    const now = Date.now();
    const last = this.lastShown.get(key);
    if (last !== undefined && now - last < REPEAT_WINDOW_MS) {
      console.debug(`[errors] suppressed a repeated toast: ${summary}`);
      return;
    }
    this.lastShown.set(key, now);
    this.messages.add({ severity: 'error', summary, detail, life: 6000 });
  }
}
