import { httpResource } from '@angular/common/http';
import {
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { VapidPublicKeyView } from '@lifehub/domain';
import { ButtonModule } from 'primeng/button';
import { PushDevice } from '../push-device.service';

/** What the "this device" card shows. */
type DeviceState =
  'unsupported' | 'unconfigured' | 'denied' | 'lost' | 'on' | 'off';

/** Where the full card lives — the compact one links there. */
const NOTIFICATIONS_PATH = '/notifications';

/**
 * This device's Web Push state (ticket 006, #120): on / off / lost ("przestały
 * działać") / denied / unsupported / unconfigured, with the fix at hand —
 * enable, re-enable, disable, forget. The full card lives on the
 * "Powiadomienia" screen; `compact` is a one-line status linking there
 * (Trening → Przypomnienia).
 */
@Component({
  selector: 'lh-push-device-card',
  imports: [ButtonModule, RouterLink],
  templateUrl: './push-device-card.html',
  styleUrl: './push-device-card.scss',
  encapsulation: ViewEncapsulation.None,
})
export class PushDeviceCard {
  protected readonly device = inject(PushDevice);

  /** One line linking to the "Powiadomienia" screen instead of the full card. */
  readonly compact = input(false);

  // region state
  protected readonly notificationsPath = NOTIFICATIONS_PATH;

  protected readonly vapid = httpResource<VapidPublicKeyView>(
    () => '/api/notifications/vapid-public-key',
  );

  protected readonly state = computed<DeviceState>(() => {
    if (!this.device.supported) return 'unsupported';
    if (this.device.subscription()) return 'on';
    if (this.vapid.hasValue() && !this.vapid.value().publicKey) {
      return 'unconfigured';
    }
    if (this.device.permission() === 'denied') return 'denied';
    if (this.device.enabledBefore()) return 'lost';
    return 'off';
  });

  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  // endregion

  constructor() {
    // The technical reason behind the plain "unavailable" notes — console only.
    effect(() => this.logState(this.state()));
  }

  // region actions
  protected async enable(): Promise<void> {
    const publicKey = this.vapid.hasValue()
      ? this.vapid.value().publicKey
      : null;
    if (!publicKey || this.busy()) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      await this.device.enable(publicKey);
    } catch (error) {
      console.warn('[push] enabling push on this device failed', error);
      this.error.set(
        this.device.permission() === 'denied'
          ? 'Przeglądarka zablokowała powiadomienia dla tej strony.'
          : 'Nie udało się włączyć powiadomień. Spróbuj ponownie.',
      );
    } finally {
      this.busy.set(false);
    }
  }

  protected async disable(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      await this.device.disable();
    } catch (error) {
      console.warn('[push] disabling push on this device failed', error);
      this.error.set('Nie udało się wyłączyć powiadomień. Spróbuj ponownie.');
    } finally {
      this.busy.set(false);
    }
  }

  protected forget(): void {
    this.device.forget();
  }
  // endregion

  private logState(state: DeviceState): void {
    switch (state) {
      case 'unsupported':
        console.info(
          '[push] unsupported here — no service worker (dev build) or no Push API in this browser',
        );
        return;
      case 'unconfigured':
        console.warn(
          '[push] the server has no VAPID keys configured — push is disabled',
        );
        return;
      default:
        return;
    }
  }
}
