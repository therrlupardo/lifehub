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

  constructor() {
    // Keep `color-scheme` in sync with the class the pre-boot script applied, so
    // Aura's `light-dark()` tokens resolve from our toggle rather than the OS.
    this.applyScheme(this.isDark());
  }

  toggle(): void {
    const next = !this.isDark();
    this.isDark.set(next);
    this.applyScheme(next);

    try {
      localStorage?.setItem(STORAGE_KEY, next ? 'dark' : 'light');
    } catch {
      /* localStorage unavailable — keep the in-memory state only. */
    }
  }

  /** Reflect the scheme on <html>: the `.lh-dark` class drives PrimeNG's dark
   *  overrides and our custom tokens; `color-scheme` drives Aura's `light-dark()`
   *  component tokens. Both must move together for a consistent manual toggle. */
  private applyScheme(dark: boolean): void {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    root.classList.toggle(DARK_CLASS, dark);
    root.style.colorScheme = dark ? 'dark' : 'light';
  }

  /** Initialize from the class the pre-boot script already applied. */
  private readInitial(): boolean {
    if (typeof document !== 'undefined') {
      return document.documentElement.classList.contains(DARK_CLASS);
    }
    return false;
  }
}
