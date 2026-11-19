import { inject, Injectable, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { SwPush } from '@angular/service-worker';
import type { PushSubscriptionRequest } from '@lifehub/domain';
import { MessageService } from 'primeng/api';
import { firstValueFrom, take } from 'rxjs';
import { NotificationsService } from './notifications.service';

/** Remembers that the user enabled push on this device, so a subscription
 * that later disappears (permission revoked, browser data cleared) can be
 * reported loudly instead of silently ending the reminders (ticket 006). */
const ENABLED_FLAG_KEY = 'lh-push-enabled';

/**
 * This device's Web Push state (ticket 006 / #20), on top of Angular's
 * `SwPush`. Enabling asks for permission, subscribes with the server's VAPID
 * key and registers the subscription with the API; tapping a reminder is
 * handled by the Angular service worker itself (`onActionClick` payload).
 */
@Injectable({ providedIn: 'root' })
export class PushDevice {
  private readonly swPush = inject(SwPush);
  private readonly api = inject(NotificationsService);
  private readonly messages = inject(MessageService);

  /** False in dev builds and browsers without a service worker / Push API. */
  readonly supported = this.swPush.isEnabled;

  /** The browser's current subscription (null = push off on this device). */
  readonly subscription = toSignal(this.swPush.subscription, {
    initialValue: null,
  });

  /** The browser's notification permission, refreshed after each request. */
  readonly permission = signal<NotificationPermission>(currentPermission());

  /** True when push was enabled here before — see {@link ENABLED_FLAG_KEY}. */
  readonly enabledBefore = signal(readEnabledFlag());

  // region actions

  /** Asks for permission, subscribes and registers the device with the API. */
  async enable(serverPublicKey: string): Promise<void> {
    try {
      const subscription = await this.swPush.requestSubscription({
        serverPublicKey,
      });
      await firstValueFrom(this.api.subscribe(toRequest(subscription)));
      this.rememberEnabled(true);
    } finally {
      this.permission.set(currentPermission());
    }
  }

  /** Unsubscribes this device and forgets it server-side. */
  async disable(): Promise<void> {
    const subscription = this.subscription();
    if (subscription) {
      await firstValueFrom(this.api.unsubscribe(subscription.endpoint));
      await this.swPush.unsubscribe();
    }
    this.rememberEnabled(false);
  }

  /** Stops warning about a lost subscription without re-enabling push. */
  forget(): void {
    this.rememberEnabled(false);
  }

  /**
   * Run when the app opens: re-registers a live subscription (heals a server
   * row the scheduler removed) and warns loudly when a subscription enabled
   * earlier is gone — reminders would otherwise just stop arriving.
   */
  verifyOnStartup(): void {
    if (!this.supported) return;
    this.swPush.subscription.pipe(take(1)).subscribe((subscription) => {
      if (subscription) {
        this.api.subscribe(toRequest(subscription)).subscribe({
          error: (error: unknown) =>
            console.warn('[push] re-registering this device failed', error),
        });
        return;
      }
      if (this.enabledBefore()) {
        console.warn('[push] the push subscription enabled earlier is gone');
        this.messages.add({
          severity: 'warn',
          summary: 'Powiadomienia nie działają',
          detail:
            'Powiadomienia na tym urządzeniu przestały działać. Włącz je ponownie w Kokpicie → Powiadomienia (zębatka).',
          sticky: true,
        });
      }
    });
  }

  // endregion

  private rememberEnabled(enabled: boolean): void {
    this.enabledBefore.set(enabled);
    try {
      if (enabled) {
        localStorage.setItem(ENABLED_FLAG_KEY, '1');
      } else {
        localStorage.removeItem(ENABLED_FLAG_KEY);
      }
    } catch (error) {
      console.debug('[push] cannot persist the push-enabled flag', error);
    }
  }
}

// region helpers

function currentPermission(): NotificationPermission {
  return typeof Notification === 'undefined'
    ? 'default'
    : Notification.permission;
}

function readEnabledFlag(): boolean {
  try {
    return localStorage.getItem(ENABLED_FLAG_KEY) === '1';
  } catch (error) {
    console.debug('[push] cannot read the push-enabled flag', error);
    return false;
  }
}

/** `PushSubscription.toJSON()` narrowed to the API contract. */
function toRequest(subscription: PushSubscription): PushSubscriptionRequest {
  const json = subscription.toJSON();
  return {
    endpoint: subscription.endpoint,
    keys: {
      p256dh: json.keys?.['p256dh'] ?? '',
      auth: json.keys?.['auth'] ?? '',
    },
  };
}

// endregion
