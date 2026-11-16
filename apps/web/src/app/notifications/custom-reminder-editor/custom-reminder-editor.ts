import { httpResource } from '@angular/common/http';
import { Component, computed, inject, ViewEncapsulation } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import type { CustomNotificationRuleView } from '@lifehub/domain';
import { ButtonModule } from 'primeng/button';
import { map } from 'rxjs';
import { BackLink } from '../../shared/back-link/back-link';
import { ReminderForm } from '../reminder-form/reminder-form';

const NOTIFICATIONS_PATH = '/notifications';

/**
 * Add / edit screen of a Własne Przypomnienie (`/notifications/new`,
 * `/notifications/:id/edit`, #120): the shared `lh-reminder-form` with
 * `kind=custom`. The rules API has no single-rule read, so editing picks the
 * rule out of the custom rules list.
 */
@Component({
  selector: 'lh-custom-reminder-editor',
  imports: [BackLink, ButtonModule, ReminderForm],
  templateUrl: './custom-reminder-editor.html',
  styleUrl: './custom-reminder-editor.scss',
  encapsulation: ViewEncapsulation.None,
})
export class CustomReminderEditor {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  // region state
  protected readonly notificationsPath = NOTIFICATIONS_PATH;

  /** Id of the edited rule; `null` on `/new`. */
  protected readonly ruleId = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('id'))),
    { initialValue: this.route.snapshot.paramMap.get('id') },
  );

  private readonly rules = httpResource<CustomNotificationRuleView[]>(
    () => (this.ruleId() ? '/api/notifications/rules?kind=custom' : undefined),
    { defaultValue: [] },
  );

  protected readonly rule = computed(() => {
    const id = this.ruleId();
    return id
      ? (this.rules.value().find((rule) => rule.id === id) ?? null)
      : null;
  });

  protected readonly loading = computed(
    () => this.ruleId() !== null && this.rules.isLoading() && !this.rule(),
  );
  protected readonly loadFailed = computed(() => !!this.rules.error());
  /** Editing an id that is not (or no longer) among the custom rules. */
  protected readonly missing = computed(
    () =>
      this.ruleId() !== null &&
      this.rules.hasValue() &&
      !this.rules.isLoading() &&
      !this.rule(),
  );
  // endregion

  // region actions
  protected reload(): void {
    this.rules.reload();
  }

  protected back(): void {
    void this.router.navigateByUrl(NOTIFICATIONS_PATH);
  }
  // endregion
}
