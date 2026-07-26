import { Injectable, signal } from '@angular/core';

const STORAGE_KEY = 'lh.theme';
const DARK_CLASS = 'lh-dark';

/**
 * Owns the light/dark scheme. The pre-boot script in index.html sets the initial
 * `.lh-dark` class on <html> before paint; this service reflects that state as a
 * signal and lets the UI flip it, persisting the choice to localStorage.
 *
 * All browser globals are guarded so the service is safe under the jsdom/vitest
 * test environment (and any non-browser platform).
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly isDark = signal<boolean>(this.readInitial());

  toggle(): void {
    const next = !this.isDark();
    this.isDark.set(next);

    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle(DARK_CLASS, next);
    }
    try {
      localStorage?.setItem(STORAGE_KEY, next ? 'dark' : 'light');
    } catch {
      /* localStorage unavailable — keep the in-memory state only. */
    }
  }

  /** Initialize from the class the pre-boot script already applied. */
  private readInitial(): boolean {
    if (typeof document !== 'undefined') {
      return document.documentElement.classList.contains(DARK_CLASS);
    }
    return false;
  }
}
