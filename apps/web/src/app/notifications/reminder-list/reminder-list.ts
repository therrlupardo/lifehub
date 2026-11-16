import {
  Component,
  computed,
  inject,
  input,
  output,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { NotificationRuleView } from '@lifehub/domain';
import { ConfirmationService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmPopup } from 'primeng/confirmpopup';
import { apiErrorMessage } from '../../shared/api-error/api-error-message';
import { RhythmLabelPipe } from '../../shared/rhythm-label/rhythm-label.pipe';
import { DAY_PLAN_REMINDER_LABELS } from '../day-plan-reminders';
import { NotificationsService } from '../notifications.service';

/**
 * The rows of a module's Przypomnienia (#118, #120): time, what the push is
 * about, its Rytm, and pause / edit / delete in place. Editing goes to
 * `<editPath>/:id/edit` — the module's host of the shared reminder form. The
 * host owns loading and the empty state and reloads on `changed`.
 */
@Component({
  selector: 'lh-reminder-list',
  imports: [ButtonModule, ConfirmPopup, RhythmLabelPipe, RouterLink],
  providers: [ConfirmationService],
  templateUrl: './reminder-list.html',
  styleUrl: './reminder-list.scss',
  encapsulation: ViewEncapsulation.None,
})
export class ReminderList {
  private readonly api = inject(NotificationsService);
  private readonly confirmation = inject(ConfirmationService);

  readonly rules = input.required<NotificationRuleView[]>();
  /** Base path of the rules' edit screen, e.g. `/training/reminders`. */
  readonly editPath = input.required<string>();

  /** A rule was paused, resumed or deleted — the host reloads the list. */
  readonly changed = output<void>();

  /** Each rule with what its push is about. */
  protected readonly rows = computed(() =>
    this.rules().map((rule) => ({ rule, title: ruleTitle(rule) })),
  );
  protected readonly error = signal<string | null>(null);

  // region actions
  protected toggleEnabled(rule: NotificationRuleView): void {
    this.error.set(null);
    this.api.updateRule(rule.id, { enabled: !rule.enabled }).subscribe({
      next: () => this.changed.emit(),
      error: (error: unknown) => {
        console.warn('[reminders] toggling the reminder failed', error);
        this.error.set(
          apiErrorMessage(
            error,
            'Nie udało się zmienić przypomnienia. Spróbuj ponownie.',
          ),
        );
      },
    });
  }

  protected confirmDelete(event: Event, rule: NotificationRuleView): void {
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

  private delete(rule: NotificationRuleView): void {
    this.error.set(null);
    this.api.removeRule(rule.id).subscribe({
      next: () => this.changed.emit(),
      error: (error: unknown) => {
        console.warn('[reminders] deleting the reminder failed', error);
        this.error.set(
          apiErrorMessage(
            error,
            'Nie udało się usunąć przypomnienia. Spróbuj ponownie.',
          ),
        );
      },
    });
  }
}

/** What the push is about — the routine, the Treść of a custom one, or the
 * Plan dnia moment. */
function ruleTitle(rule: NotificationRuleView): string {
  switch (rule.kind) {
    case 'routine':
      return rule.routineName;
    case 'custom':
      return rule.title;
    case 'morning-review':
    case 'evening-planning':
      return DAY_PLAN_REMINDER_LABELS[rule.kind];
  }
}
