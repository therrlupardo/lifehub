import { Component, computed, inject, ViewEncapsulation } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { catchError, of, shareReplay, switchMap } from 'rxjs';
import { isDayPlanRule } from '../../notifications/day-plan-reminders';
import { NotificationsService } from '../../notifications/notifications.service';
import { ReminderList } from '../../notifications/reminder-list/reminder-list';
import { Icon } from '../../shared/icon/icon';

/** Base path of the add / edit screen of these rules. */
const REMINDERS_PATH = '/day-plan/reminders';

/**
 * The Plan dnia Przypomnienia in the settings of the Plan dnia screen (#126,
 * #107 variant C): Poranny przegląd and Wieczorne planowanie rules in the
 * shared `lh-reminder-list`, "Dodaj" to the shared form. Opening it gives
 * the user the default rules (7:00 and 21:00 daily) the first time ever —
 * the API remembers, so deleted defaults stay deleted.
 */
@Component({
  selector: 'lh-day-plan-reminders',
  imports: [ButtonModule, Icon, ReminderList, RouterLink],
  templateUrl: './day-plan-reminders.html',
  styleUrl: './day-plan-reminders.scss',
  encapsulation: ViewEncapsulation.None,
  host: { class: 'lh-day-plan-reminders' },
})
export class DayPlanReminders {
  private readonly api = inject(NotificationsService);

  protected readonly remindersPath = REMINDERS_PATH;

  /** Asked once per visit, before the first list read; reloads only list. */
  private readonly defaultsApplied$ = this.api.applyDefaults('day-plan').pipe(
    catchError((error: unknown) => {
      console.warn(
        '[day-plan] giving the default reminders failed — listing the existing ones',
        error,
      );
      return of(undefined);
    }),
    shareReplay(1),
  );

  protected readonly rules = rxResource({
    stream: () =>
      this.defaultsApplied$.pipe(switchMap(() => this.api.listRules())),
    defaultValue: [],
  });

  protected readonly dayPlanRules = computed(() =>
    this.rules.value().filter(isDayPlanRule),
  );
}
