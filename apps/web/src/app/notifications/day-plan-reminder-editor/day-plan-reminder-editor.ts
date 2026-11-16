import { httpResource } from '@angular/common/http';
import {
  Component,
  computed,
  inject,
  linkedSignal,
  ViewEncapsulation,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
  DAY_PLAN_NOTIFICATION_KINDS,
  isDayPlanNotificationKind,
  type DayPlanNotificationKind,
  type DayPlanNotificationRuleView,
  type NotificationRuleView,
} from '@lifehub/domain';
import { ButtonModule } from 'primeng/button';
import { SelectButtonModule } from 'primeng/selectbutton';
import { map } from 'rxjs';
import { BackLink } from '../../shared/back-link/back-link';
import { DAY_PLAN_REMINDER_LABELS, isDayPlanRule } from '../day-plan-reminders';
import { ReminderForm } from '../reminder-form/reminder-form';

const DAY_PLAN_PATH = '/day-plan';

/**
 * Add / edit screen of a Plan dnia Przypomnienie (`/day-plan/reminders/new
 * [?kind=…]`, `/day-plan/reminders/:id/edit`, #126): the shared
 * `lh-reminder-form` with `kind=morning-review` or `evening-planning`. A new
 * rule picks its kind here (from `?kind=`, Poranny przegląd by default); an
 * edited one keeps it. The rules API has no single-rule read, so editing
 * picks the rule out of the rules list.
 */
@Component({
  selector: 'lh-day-plan-reminder-editor',
  imports: [
    BackLink,
    ButtonModule,
    FormsModule,
    ReminderForm,
    SelectButtonModule,
  ],
  templateUrl: './day-plan-reminder-editor.html',
  styleUrl: './day-plan-reminder-editor.scss',
  encapsulation: ViewEncapsulation.None,
})
export class DayPlanReminderEditor {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  // region state
  protected readonly dayPlanPath = DAY_PLAN_PATH;
  protected readonly kindOptions = DAY_PLAN_NOTIFICATION_KINDS.map((kind) => ({
    value: kind,
    label: DAY_PLAN_REMINDER_LABELS[kind],
  }));

  /** Id of the edited rule; `null` on `/new`. */
  protected readonly ruleId = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('id'))),
    { initialValue: this.route.snapshot.paramMap.get('id') },
  );

  private readonly kindParam = toSignal(
    this.route.queryParamMap.pipe(map((params) => params.get('kind'))),
    { initialValue: this.route.snapshot.queryParamMap.get('kind') },
  );

  private readonly rules = httpResource<NotificationRuleView[]>(
    () => (this.ruleId() ? '/api/notifications/rules' : undefined),
    { defaultValue: [] },
  );

  protected readonly rule = computed<DayPlanNotificationRuleView | null>(() => {
    const id = this.ruleId();
    const rule = id
      ? this.rules.value().find((candidate) => candidate.id === id)
      : undefined;
    return rule && isDayPlanRule(rule) ? rule : null;
  });

  /** The edited rule's kind, or the one picked for a new rule. */
  protected readonly kind = linkedSignal<DayPlanNotificationKind>(() => {
    const kind = this.rule()?.kind ?? this.kindParam();
    return isDayPlanNotificationKind(kind) ? kind : 'morning-review';
  });
  protected readonly kindLabel = computed(
    () => DAY_PLAN_REMINDER_LABELS[this.kind()],
  );

  protected readonly loading = computed(
    () => this.ruleId() !== null && this.rules.isLoading() && !this.rule(),
  );
  protected readonly loadFailed = computed(() => !!this.rules.error());
  /** Editing an id that is not (or no longer) a Plan dnia rule. */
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
    void this.router.navigateByUrl(DAY_PLAN_PATH);
  }
  // endregion
}
