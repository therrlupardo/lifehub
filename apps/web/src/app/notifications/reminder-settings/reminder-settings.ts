import { httpResource } from '@angular/common/http';
import { Component, ViewEncapsulation } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { RoutineNotificationRuleView } from '@lifehub/domain';
import { ButtonModule } from 'primeng/button';
import { BackLink } from '../../shared/back-link/back-link';
import { Icon } from '../../shared/icon/icon';
import type { RoutineDto } from '../../training/training.service';
import { PushDeviceCard } from '../push-device-card/push-device-card';
import { ReminderList } from '../reminder-list/reminder-list';

/** Base path of this screen — adding and editing live below it. */
const REMINDERS_PATH = '/training/reminders';

/**
 * Trening → Przypomnienia (ticket 006 / #20, #118): the routine
 * `NotificationRule`s — routine × Rytm × time; adding and editing go to the
 * shared reminder form (`RoutineReminderEditor`, #119). This device's push
 * state is a one-line summary; enabling and fixing it live on the
 * "Powiadomienia" screen (#120). A reminder is an alarm only: ignoring it has
 * no effect on streaks or goals.
 */
@Component({
  selector: 'lh-reminder-settings',
  imports: [
    BackLink,
    ButtonModule,
    Icon,
    PushDeviceCard,
    ReminderList,
    RouterLink,
  ],
  templateUrl: './reminder-settings.html',
  styleUrl: './reminder-settings.scss',
  encapsulation: ViewEncapsulation.None,
})
export class ReminderSettings {
  protected readonly remindersPath = REMINDERS_PATH;

  protected readonly routines = httpResource<RoutineDto[]>(
    () => '/api/training/routines',
    { defaultValue: [] },
  );
  /** Routine rules only — this screen is the training view of the rules. */
  protected readonly reminders = httpResource<RoutineNotificationRuleView[]>(
    () => '/api/notifications/rules?kind=routine',
    { defaultValue: [] },
  );
}
