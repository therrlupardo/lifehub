import { httpResource } from '@angular/common/http';
import { Component, computed, ViewEncapsulation } from '@angular/core';
import { RouterLink } from '@angular/router';
import type {
  CustomNotificationRuleView,
  NotificationRuleView,
} from '@lifehub/domain';
import { ButtonModule } from 'primeng/button';
import { BackLink } from '../../shared/back-link/back-link';
import { Icon } from '../../shared/icon/icon';
import { isDayPlanRule } from '../day-plan-reminders';
import { PushDeviceCard } from '../push-device-card/push-device-card';
import { ReminderList } from '../reminder-list/reminder-list';

/** Base path of this screen — adding and editing Własne live below it. */
const NOTIFICATIONS_PATH = '/notifications';

/**
 * "Powiadomienia" (#107 variant C, #120), opened by the cog in the Kokpit
 * header: this device's push state with its fix, the Własne Przypomnienia
 * (static text, a Rytm and the screen a tap opens) and shortcuts to the
 * modules that keep their own reminders (Trening → Przypomnienia, Plan dnia).
 */
@Component({
  selector: 'lh-notification-settings',
  imports: [
    BackLink,
    ButtonModule,
    Icon,
    PushDeviceCard,
    ReminderList,
    RouterLink,
  ],
  templateUrl: './notification-settings.html',
  styleUrl: './notification-settings.scss',
  encapsulation: ViewEncapsulation.None,
})
export class NotificationSettings {
  protected readonly notificationsPath = NOTIFICATIONS_PATH;

  /** Every kind in one request — the custom list and the module counts. */
  protected readonly rules = httpResource<NotificationRuleView[]>(
    () => '/api/notifications/rules',
    { defaultValue: [] },
  );

  protected readonly customRules = computed(() =>
    this.rules
      .value()
      .filter(
        (rule): rule is CustomNotificationRuleView => rule.kind === 'custom',
      ),
  );
  /** `null` until the first load — no misleading "0" while it runs. */
  protected readonly routineRuleCount = computed(() =>
    this.ruleCount((rule) => rule.kind === 'routine'),
  );
  protected readonly dayPlanRuleCount = computed(() =>
    this.ruleCount(isDayPlanRule),
  );

  /** How many rules match — `null` until the first load. */
  private ruleCount(
    matches: (rule: NotificationRuleView) => boolean,
  ): number | null {
    return this.rules.isLoading() && !this.rules.value().length
      ? null
      : this.rules.value().filter(matches).length;
  }
}
