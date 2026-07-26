import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  isDevMode,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideRouter } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { providePrimeNG } from 'primeng/config';
import { environment } from '../environments/environment';
import { appRoutes } from './app.routes';
import { credentialsInterceptor } from './auth/credentials.interceptor';
import { AuroraPreset } from './theme';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(appRoutes),
    provideHttpClient(withInterceptors([credentialsInterceptor])),
    provideAnimationsAsync(),
    providePrimeNG({
      theme: {
        preset: AuroraPreset,
        options: {
          // Light/dark follows the OS setting (aurora identity, memory note).
          darkModeSelector: 'system',
        },
      },
      // PrimeNG v22 (PrimeUI) licence key, injected from the root .env at build
      // time (see scripts/gen-web-env.mjs). Empty in unlicensed builds.
      license: environment.primengLicense || undefined,
    }),
    // PWA shell: the service worker only exists in production builds
    // (see serviceWorker in project.json), so keep it disabled in dev.
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
  ],
};
