import { Component, inject, signal, ViewEncapsulation } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import type { RecurringTaskView } from '@lifehub/domain';
import { ConfirmationService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmPopup } from 'primeng/confirmpopup';
import type { Observable } from 'rxjs';
import { apiErrorMessage } from '../../shared/api-error/api-error-message';
import { BackLink } from '../../shared/back-link/back-link';
import { Icon } from '../../shared/icon/icon';
import { RhythmLabelPipe } from '../../shared/rhythm-label/rhythm-label.pipe';
import { DayPlanService } from '../day-plan.service';

/**
 * Zadania cykliczne (#124, prototype #106 variant D) at `/day-plan/recurring`,
 * reached from the Plan dnia settings: the templates with their Rytm and
 * Odwołanie, paused ones muted. Each can be paused / resumed, edited
 * (`RecurringTaskEditor`) or removed after a confirmation. A change only
 * affects days that do not have the Zadanie in their plan yet.
 */
@Component({
  selector: 'lh-recurring-tasks',
  imports: [
    BackLink,
    ButtonModule,
    ConfirmPopup,
    Icon,
    RhythmLabelPipe,
    RouterLink,
  ],
  providers: [ConfirmationService],
  templateUrl: './recurring-tasks.html',
  styleUrl: './recurring-tasks.scss',
  encapsulation: ViewEncapsulation.None,
})
export class RecurringTasks {
  private readonly api = inject(DayPlanService);
  private readonly confirmation = inject(ConfirmationService);

  // region state

  protected readonly templates = rxResource({
    stream: () => this.api.recurringTasks(),
  });

  /** Templates with a change on its way — their actions wait. */
  protected readonly busyIds = signal<ReadonlySet<string>>(new Set());
  /** The last failed action, in plain Polish; cleared by the next one. */
  protected readonly error = signal<string | null>(null);

  // endregion

  // region actions

  protected toggleActive(template: RecurringTaskView): void {
    this.run(
      template,
      'Nie udało się zmienić zadania cyklicznego.',
      () =>
        this.api.updateRecurringTask(template.id, {
          active: !template.active,
        }),
      (updated) =>
        this.templates.update((list) =>
          list?.map((each) => (each.id === updated.id ? updated : each)),
        ),
    );
  }

  protected confirmRemove(event: Event, template: RecurringTaskView): void {
    this.confirmation.confirm({
      target: event.currentTarget as EventTarget,
      message:
        'Usunąć to zadanie cykliczne? Zadania już dodane do planów zostaną.',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Usuń',
      rejectLabel: 'Anuluj',
      acceptButtonProps: { severity: 'danger' },
      rejectButtonProps: { severity: 'secondary', text: true },
      accept: () => this.remove(template),
    });
  }

  private remove(template: RecurringTaskView): void {
    this.run(
      template,
      'Nie udało się usunąć zadania cyklicznego.',
      () => this.api.removeRecurringTask(template.id),
      () =>
        this.templates.update((list) =>
          list?.filter((each) => each.id !== template.id),
        ),
    );
  }

  private run<Result>(
    template: RecurringTaskView,
    failure: string,
    request: () => Observable<Result>,
    onSuccess: (result: Result) => void,
  ): void {
    if (this.busyIds().has(template.id)) return;
    this.busyIds.update((ids) => new Set(ids).add(template.id));
    this.error.set(null);
    request().subscribe({
      next: (result) => {
        this.release(template.id);
        onSuccess(result);
      },
      error: (error: unknown) => {
        console.warn('[day-plan] recurring task action failed', error);
        this.release(template.id);
        this.error.set(apiErrorMessage(error, failure));
      },
    });
  }

  private release(id: string): void {
    this.busyIds.update((ids) => {
      const next = new Set(ids);
      next.delete(id);
      return next;
    });
  }

  // endregion
}
