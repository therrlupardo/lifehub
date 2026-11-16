import { httpResource } from '@angular/common/http';
import {
  Component,
  computed,
  effect,
  inject,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import type {
  RoutineNotificationRuleView,
  VapidPublicKeyView,
} from '@lifehub/domain';
import { ConfirmationService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmPopup } from 'primeng/confirmpopup';
import { Dialog } from 'primeng/dialog';
import { apiErrorMessage } from '../../shared/api-error/api-error-message';
import { BackLink } from '../../shared/back-link/back-link';
import { Icon } from '../../shared/icon/icon';
import type { RoutineDto } from '../../training/training.service';
import { NotificationsService } from '../notifications.service';
import { PushDevice } from '../push-device.service';
import { formatRhythm } from '../reminder-labels';
import { ReminderForm } from '../reminder-form/reminder-form';

/** What the "this device" card shows. */
type DeviceState =
  'unsupported' | 'unconfigured' | 'denied' | 'lost' | 'on' | 'off';

type ReminderDialog =
  | { mode: 'closed' }
  | { mode: 'add' }
  | { mode: 'edit'; rule: RoutineNotificationRuleView };

/**
 * Reminder settings (ticket 006 / #20, #118): enable Web Push on this device
 * and manage the routine `NotificationRule`s — routine × Rytm × time. A reminder is an
 * alarm only: ignoring it has no effect on streaks or goals.
 */
@Component({
  selector: 'lh-reminder-settings',
  imports: [BackLink, ButtonModule, ConfirmPopup, Dialog, Icon, ReminderForm],
  providers: [ConfirmationService],
  templateUrl: './reminder-settings.html',
  styleUrl: './reminder-settings.scss',
  encapsulation: ViewEncapsulation.None,
})
export class ReminderSettings {
  private readonly api = inject(NotificationsService);
  private readonly confirmation = inject(ConfirmationService);
  protected readonly device = inject(PushDevice);

  // region state
  protected readonly vapid = httpResource<VapidPublicKeyView>(
    () => '/api/notifications/vapid-public-key',
  );
  protected readonly routines = httpResource<RoutineDto[]>(
    () => '/api/training/routines',
    { defaultValue: [] },
  );
  /** Routine rules only — this screen is the training view of the rules. */
  protected readonly reminders = httpResource<RoutineNotificationRuleView[]>(
    () => '/api/notifications/rules?kind=routine',
    { defaultValue: [] },
  );

  protected readonly deviceState = computed<DeviceState>(() => {
    if (!this.device.supported) return 'unsupported';
    if (this.device.subscription()) return 'on';
    if (this.vapid.hasValue() && !this.vapid.value().publicKey) {
      return 'unconfigured';
    }
    if (this.device.permission() === 'denied') return 'denied';
    if (this.device.enabledBefore()) return 'lost';
    return 'off';
  });

  constructor() {
    // The technical reason behind the plain "unavailable" notes — console only.
    effect(() => this.logDeviceState(this.deviceState()));
  }

  private logDeviceState(state: DeviceState): void {
    switch (state) {
      case 'unsupported':
        console.info(
          '[reminders] push unsupported here — no service worker (dev build) or no Push API in this browser',
        );
        return;
      case 'unconfigured':
        console.warn(
          '[reminders] the server has no VAPID keys configured — push is disabled',
        );
        return;
      default:
        return;
    }
  }

  /** Rules with their display labels. */
  protected readonly rows = computed(() =>
    this.reminders.value().map((rule) => ({
      rule,
      days: formatRhythm(rule.rhythm),
    })),
  );

  protected readonly deviceBusy = signal(false);
  protected readonly deviceError = signal<string | null>(null);
  protected readonly listError = signal<string | null>(null);

  protected readonly dialog = signal<ReminderDialog>({ mode: 'closed' });
  protected readonly dialogOpen = computed(
    () => this.dialog().mode !== 'closed',
  );
  protected readonly editedRule = computed(() => {
    const dialog = this.dialog();
    return dialog.mode === 'edit' ? dialog.rule : null;
  });
  // endregion

  // region device
  protected async enableDevice(): Promise<void> {
    const publicKey = this.vapid.hasValue()
      ? this.vapid.value().publicKey
      : null;
    if (!publicKey || this.deviceBusy()) return;
    this.deviceBusy.set(true);
    this.deviceError.set(null);
    try {
      await this.device.enable(publicKey);
    } catch (error) {
      console.warn('[reminders] enabling push on this device failed', error);
      this.deviceError.set(
        this.device.permission() === 'denied'
          ? 'Przeglądarka zablokowała powiadomienia dla tej strony.'
          : 'Nie udało się włączyć powiadomień. Spróbuj ponownie.',
      );
    } finally {
      this.deviceBusy.set(false);
    }
  }

  protected async disableDevice(): Promise<void> {
    if (this.deviceBusy()) return;
    this.deviceBusy.set(true);
    this.deviceError.set(null);
    try {
      await this.device.disable();
    } catch (error) {
      console.warn('[reminders] disabling push on this device failed', error);
      this.deviceError.set(
        'Nie udało się wyłączyć powiadomień. Spróbuj ponownie.',
      );
    } finally {
      this.deviceBusy.set(false);
    }
  }

  protected forgetDevice(): void {
    this.device.forget();
  }
  // endregion

  // region rules
  protected openAdd(): void {
    this.listError.set(null);
    this.dialog.set({ mode: 'add' });
  }

  protected openEdit(rule: RoutineNotificationRuleView): void {
    this.listError.set(null);
    this.dialog.set({ mode: 'edit', rule });
  }

  protected closeDialog(): void {
    this.dialog.set({ mode: 'closed' });
  }

  protected onSaved(): void {
    this.closeDialog();
    this.reminders.reload();
  }

  protected toggleEnabled(rule: RoutineNotificationRuleView): void {
    this.listError.set(null);
    this.api.updateRule(rule.id, { enabled: !rule.enabled }).subscribe({
      next: () => this.reminders.reload(),
      error: (error: unknown) => {
        console.warn('[reminders] toggling the reminder failed', error);
        this.listError.set(
          apiErrorMessage(
            error,
            'Nie udało się zmienić przypomnienia. Spróbuj ponownie.',
          ),
        );
      },
    });
  }

  protected confirmDelete(
    event: Event,
    rule: RoutineNotificationRuleView,
  ): void {
    this.confirmation.confirm({
      target: event.currentTarget as EventTarget,
      message: 'Usunąć to przypomnienie?',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Usuń',
      rejectLabel: 'Anuluj',
      acceptButtonProps: { severity: 'danger' },
      rejectButtonProps: { severity: 'secondary', text: true },
      accept: () => this.delete(rule),
    });
  }
  // endregion

  private delete(rule: RoutineNotificationRuleView): void {
    this.listError.set(null);
    this.api.removeRule(rule.id).subscribe({
      next: () => this.reminders.reload(),
      error: (error: unknown) => {
        console.warn('[reminders] deleting the reminder failed', error);
        this.listError.set(
          apiErrorMessage(
            error,
            'Nie udało się usunąć przypomnienia. Spróbuj ponownie.',
          ),
        );
      },
    });
  }
}
