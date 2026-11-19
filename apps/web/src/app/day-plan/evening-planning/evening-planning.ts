import {
  Component,
  computed,
  inject,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import {
  polishCalendarDay,
  shiftCalendarDay,
  type CatchUpSuggestionView,
  type TaskRefView,
  type TaskView,
} from '@lifehub/domain';
import { ConfirmationService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmPopup } from 'primeng/confirmpopup';
import { InputTextModule } from 'primeng/inputtext';
import { forkJoin, type Observable } from 'rxjs';
import { RoutinePreview } from '../../training/routine-preview/routine-preview';
import { apiErrorMessage } from '../../shared/api-error/api-error-message';
import { dayHeadingLabel } from '../day-plan-calendar';
import { DayPlanEditor } from '../day-plan-editor';
import { DayPlanService } from '../day-plan.service';
import { TaskRow, type TaskRowPermissions } from '../task-row/task-row';

/** The wizard's steps, in order. */
type EveningStep = 'today' | 'catch-up' | 'tomorrow';

const STEPS: readonly EveningStep[] = ['today', 'catch-up', 'tomorrow'];

/** A Nadrobienie suggestion with its origin worded for the card. */
interface CatchUpCard extends CatchUpSuggestionView {
  origin: string;
}

/** Today: tick or skip what happened; notes stay read-only here. */
const TODAY_PERMISSIONS: TaskRowPermissions = {
  tick: true,
  skip: true,
  edit: false,
};

/** Tomorrow: no skipping ahead (decision #106) — tick, note, remove. */
const TOMORROW_PERMISSIONS: TaskRowPermissions = {
  tick: true,
  skip: false,
  edit: true,
};

/**
 * Wieczorne planowanie (#123, prototype #106 variant D) at `/day-plan/evening`:
 * a 3-step wizard with a footer row `[← wstecz] … [Pomiń] [→]` under the step.
 *
 * 1. Jak poszło dziś? — today's whole list, done ones too; tick or skip.
 * 2. Nadrobić? — Nadrobienie suggestions as cards: ✓ copies onto tomorrow,
 *    ✕ dismisses for good; Pomiń dismisses all of them and moves on. With
 *    nothing to catch up the step says so (it is not skipped, so the wizard
 *    always reads 1/3 → 3/3).
 * 3. Jutro — tomorrow's plan with its Zadania cykliczne; add one-offs, remove.
 *
 * Zatwierdź marks tomorrow Ułożony and opens it on the day plan screen. An
 * already Ułożony tomorrow can be revisited the same way — edits save at once
 * and Zatwierdź keeps it Ułożony (the API is idempotent).
 *
 * An Odwołanie's action previews its routine in a dialog here instead of
 * opening the routine start screen, so planning is never left half-way.
 *
 * Steps 2 and 3 fetch their data each time they are entered, so ticking today
 * changes the suggestions and an accepted copy shows up on tomorrow's list.
 */
@Component({
  selector: 'lh-evening-planning',
  imports: [
    ButtonModule,
    ConfirmPopup,
    InputTextModule,
    RouterLink,
    RoutinePreview,
    TaskRow,
  ],
  providers: [ConfirmationService],
  templateUrl: './evening-planning.html',
  styleUrl: './evening-planning.scss',
  encapsulation: ViewEncapsulation.None,
})
export class EveningPlanning {
  private readonly api = inject(DayPlanService);
  private readonly confirmation = inject(ConfirmationService);
  private readonly router = inject(Router);

  protected readonly today = polishCalendarDay(new Date());
  protected readonly tomorrow = shiftCalendarDay(this.today, 1);
  protected readonly tomorrowLabel = dayHeadingLabel(this.tomorrow);

  protected readonly todayPermissions = TODAY_PERMISSIONS;
  protected readonly tomorrowPermissions = TOMORROW_PERMISSIONS;
  protected readonly steps = STEPS;

  // region steps

  protected readonly stepIndex = signal(0);
  protected readonly step = computed<EveningStep>(
    () => STEPS[this.stepIndex()],
  );
  protected readonly isLastStep = computed(
    () => this.stepIndex() === STEPS.length - 1,
  );

  protected next(): void {
    this.stepIndex.update((index) => Math.min(index + 1, STEPS.length - 1));
  }

  protected back(): void {
    this.stepIndex.update((index) => Math.max(index - 1, 0));
  }

  // endregion

  // region step 1: today

  protected readonly todayPlan = rxResource({
    params: () => this.today,
    stream: ({ params: day }) => this.api.day(day),
  });

  protected readonly todayEditor = new DayPlanEditor(this.todayPlan);

  protected readonly todayTasks = computed<TaskView[]>(() =>
    this.todayPlan.hasValue() ? this.todayPlan.value().tasks : [],
  );

  protected toggleSkip(task: TaskView): void {
    this.todayEditor.setStatus(
      task,
      task.status === 'skipped' ? 'todo' : 'skipped',
    );
  }

  // endregion

  // region step 2: Nadrobienie

  /** Idle (`undefined` params) outside the step; refetched on every entry. */
  protected readonly catchUp = rxResource({
    params: () => (this.step() === 'catch-up' ? this.tomorrow : undefined),
    stream: ({ params: day }) => this.api.catchUp(day),
  });

  /** The suggestions, each with where it comes from ("niezrobione dziś"…). */
  protected readonly suggestions = computed<CatchUpCard[]>(() =>
    (this.catchUp.hasValue() ? this.catchUp.value() : []).map((suggestion) => ({
      ...suggestion,
      origin:
        suggestion.fromDate === this.today
          ? 'niezrobione dziś'
          : `pominięte · ${dayHeadingLabel(suggestion.fromDate)}`,
    })),
  );

  /** Suggestions with an accept / dismiss on its way. */
  protected readonly decidingIds = signal<ReadonlySet<string>>(new Set());
  protected readonly dismissingAll = signal(false);
  protected readonly catchUpError = signal<string | null>(null);

  protected accept(suggestion: CatchUpSuggestionView): void {
    this.decide(
      suggestion,
      this.api.acceptCatchUp(this.tomorrow, suggestion.taskId),
      'Nie udało się dodać zadania na jutro.',
    );
  }

  protected dismiss(suggestion: CatchUpSuggestionView): void {
    this.decide(
      suggestion,
      this.api.dismissCatchUp(this.tomorrow, suggestion.taskId),
      'Nie udało się odrzucić podpowiedzi.',
    );
  }

  /** Pomiń: dismisses every remaining suggestion, then moves to Jutro. */
  protected dismissAllAndContinue(): void {
    const remaining = this.suggestions();
    if (remaining.length === 0) {
      this.next();
      return;
    }
    this.dismissingAll.set(true);
    this.catchUpError.set(null);
    forkJoin(
      remaining.map((suggestion) =>
        this.api.dismissCatchUp(this.tomorrow, suggestion.taskId),
      ),
    ).subscribe({
      next: () => {
        this.dismissingAll.set(false);
        this.next();
      },
      error: (error: unknown) => {
        this.dismissingAll.set(false);
        this.catchUpError.set(
          apiErrorMessage(error, 'Nie udało się odrzucić podpowiedzi.'),
        );
        // Some may have gone through — show what is really left.
        this.catchUp.reload();
      },
    });
  }

  private decide(
    suggestion: CatchUpSuggestionView,
    request: Observable<unknown>,
    failure: string,
  ): void {
    const { taskId } = suggestion;
    if (this.decidingIds().has(taskId)) return;
    this.decidingIds.update((ids) => new Set(ids).add(taskId));
    this.catchUpError.set(null);
    request.subscribe({
      next: () => {
        this.releaseSuggestion(taskId);
        this.catchUp.update((current) =>
          current?.filter((each) => each.taskId !== taskId),
        );
      },
      error: (error: unknown) => {
        this.releaseSuggestion(taskId);
        this.catchUpError.set(apiErrorMessage(error, failure));
      },
    });
  }

  private releaseSuggestion(taskId: string): void {
    this.decidingIds.update((ids) => {
      const next = new Set(ids);
      next.delete(taskId);
      return next;
    });
  }

  // endregion

  // region step 3: tomorrow

  /** Idle outside the step; refetched on entry so accepted copies show up. */
  protected readonly tomorrowPlan = rxResource({
    params: () => (this.step() === 'tomorrow' ? this.tomorrow : undefined),
    stream: ({ params: day }) => this.api.day(day),
  });

  protected readonly tomorrowEditor = new DayPlanEditor(this.tomorrowPlan);

  protected readonly tomorrowTasks = computed<TaskView[]>(() =>
    this.tomorrowPlan.hasValue() ? this.tomorrowPlan.value().tasks : [],
  );

  protected readonly tomorrowPlanned = computed(
    () =>
      this.tomorrowPlan.hasValue() &&
      this.tomorrowPlan.value().plannedAt !== null,
  );

  protected readonly newTitle = signal('');

  protected addTask(): void {
    this.tomorrowEditor.add(this.newTitle(), () => this.newTitle.set(''));
  }

  protected saveNote(task: TaskView, note: string, row: TaskRow): void {
    this.tomorrowEditor.saveNote(task, note, () => row.collapse());
  }

  protected confirmRemove(event: Event, task: TaskView): void {
    this.confirmation.confirm({
      target: event.currentTarget as EventTarget,
      message: 'Usunąć to zadanie z planu?',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Usuń',
      rejectLabel: 'Anuluj',
      acceptButtonProps: { severity: 'danger' },
      rejectButtonProps: { severity: 'secondary', text: true },
      accept: () => this.tomorrowEditor.remove(task),
    });
  }

  // endregion

  // region Odwołanie preview

  /** The Odwołanie whose routine is shown read-only; `null` = closed. */
  protected readonly previewedRef = signal<TaskRefView | null>(null);

  // endregion

  // region approve

  protected readonly approving = signal(false);
  protected readonly approveError = signal<string | null>(null);

  /** Zatwierdź: tomorrow becomes Ułożony, then its day plan opens. */
  protected approve(): void {
    if (this.approving()) return;
    this.approving.set(true);
    this.approveError.set(null);
    this.api.approve(this.tomorrow).subscribe({
      next: () => {
        this.approving.set(false);
        void this.router.navigate(['/day-plan', this.tomorrow]);
      },
      error: (error: unknown) => {
        this.approving.set(false);
        this.approveError.set(
          apiErrorMessage(error, 'Nie udało się zatwierdzić planu.'),
        );
      },
    });
  }

  // endregion
}
