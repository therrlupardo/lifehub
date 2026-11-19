import { httpResource } from '@angular/common/http';
import { Component, computed, inject, ViewEncapsulation } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import type { RoutineNotificationRuleView } from '@lifehub/domain';
import { ButtonModule } from 'primeng/button';
import { map } from 'rxjs';
import { BackLink } from '../../shared/back-link/back-link';
import type { RoutineDto } from '../../training/training.service';
import { ReminderForm } from '../reminder-form/reminder-form';

const REMINDERS_PATH = '/training/reminders';

/**
 * Add / edit screen of a routine Przypomnienie (`/training/reminders/new`,
 * `/training/reminders/:id/edit`, #119): the shared `lh-reminder-form` with
 * `kind=routine`. The rules API has no single-rule read, so editing picks the
 * rule out of the routine rules list.
 */
@Component({
  selector: 'lh-routine-reminder-editor',
  imports: [BackLink, ButtonModule, ReminderForm],
  templateUrl: './routine-reminder-editor.html',
  styleUrl: './routine-reminder-editor.scss',
  encapsulation: ViewEncapsulation.None,
})
export class RoutineReminderEditor {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  // region state
  protected readonly remindersPath = REMINDERS_PATH;

  /** Id of the edited rule; `null` on `/new`. */
  protected readonly ruleId = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('id'))),
    { initialValue: this.route.snapshot.paramMap.get('id') },
  );

  protected readonly routines = httpResource<RoutineDto[]>(
    () => '/api/training/routines',
    { defaultValue: [] },
  );
  private readonly rules = httpResource<RoutineNotificationRuleView[]>(
    () => (this.ruleId() ? '/api/notifications/rules?kind=routine' : undefined),
    { defaultValue: [] },
  );

  protected readonly rule = computed(() => {
    const id = this.ruleId();
    return id
      ? (this.rules.value().find((rule) => rule.id === id) ?? null)
      : null;
  });

  protected readonly loading = computed(
    () =>
      (this.routines.isLoading() && !this.routines.value().length) ||
      (this.ruleId() !== null && this.rules.isLoading() && !this.rule()),
  );
  protected readonly loadFailed = computed(
    () => !!this.routines.error() || !!this.rules.error(),
  );
  /** Editing an id that is not (or no longer) among the routine rules. */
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
    this.routines.reload();
    this.rules.reload();
  }

  protected back(): void {
    void this.router.navigateByUrl(REMINDERS_PATH);
  }
  // endregion
}
