import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  isDevMode,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideRouter } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { environment } from '../environments/environment';
import { appRoutes } from './app.routes';
import { credentialsInterceptor } from './auth/credentials.interceptor';
import { errorInterceptor } from './errors/error.interceptor';
import { POLISH_TRANSLATION } from './primeng-polish';
import { AuroraPreset } from './theme';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(appRoutes),
    MessageService,
    provideHttpClient(
      withInterceptors([credentialsInterceptor, errorInterceptor]),
    ),
    provideAnimationsAsync(),
    providePrimeNG({
      theme: {
        preset: AuroraPreset,
        options: {
          // Class-driven dark mode: the `.lh-dark` class on <html> is the single
          // source of truth, toggled by the pre-boot script and ThemeService so a
          // manual override (persisted) works while still defaulting to the OS.
          darkModeSelector: '.lh-dark',
        },
      },
      // PrimeNG v22 (PrimeUI) licence key, injected from the root .env at build
      // time (see scripts/gen-web-env.mjs). Empty in unlicensed builds.
      license: environment.primengLicense || undefined,
      translation: POLISH_TRANSLATION,
    }),
    // PWA shell: the service worker only exists in production builds
    // (see serviceWorker in project.json), so keep it disabled in dev.
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
  ],
};
