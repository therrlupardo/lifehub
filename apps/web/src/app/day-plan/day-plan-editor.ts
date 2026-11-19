import { inject, signal, type WritableResource } from '@angular/core';
import type {
  DayPlanView,
  Rhythm,
  TaskStatus,
  TaskView,
  UpdateTaskRequest,
} from '@lifehub/domain';
import type { Observable } from 'rxjs';
import { apiErrorMessage } from '../shared/api-error/api-error-message';
import { DayPlanService } from './day-plan.service';
import { checkedStatus, replaceTask } from './day-plan-tasks';

/**
 * Edits of one loaded Plan dnia: ticking, skipping, notes, adding (one-off or
 * as a Zadanie cykliczne) and removing Zadania. Each call goes to the API and, once it answers, patches the loaded
 * plan in place — no reload, so the list does not flicker. Shared by the
 * Kokpit tile and the day plan screen (and the Wieczorne planowanie wizard,
 * #123). Construct it in an injection context (a field initializer).
 */
export class DayPlanEditor {
  private readonly api = inject(DayPlanService);

  /** Zadania with a change on its way to the server — their controls wait. */
  readonly busyIds = signal<ReadonlySet<string>>(new Set());
  readonly adding = signal(false);
  /** The last failure, in plain Polish; cleared by the next edit. */
  readonly error = signal<string | null>(null);

  constructor(
    private readonly plan: WritableResource<DayPlanView | undefined>,
  ) {}

  // region status

  /** The round check: ticks a Zadanie, or unticks a done one. */
  toggle(task: TaskView): void {
    this.setStatus(task, checkedStatus(task.status));
  }

  setStatus(task: TaskView, status: TaskStatus): void {
    this.update(task, { status }, 'Nie udało się zmienić zadania.');
  }

  // endregion

  // region note, add, remove

  /** Saves the note (blank clears it); `onSaved` runs once the API accepted it. */
  saveNote(task: TaskView, note: string, onSaved?: () => void): void {
    const trimmed = note.trim();
    this.update(
      task,
      { note: trimmed === '' ? null : trimmed },
      'Nie udało się zapisać notatki.',
      onSaved,
    );
  }

  /** Appends a one-off Zadanie to the plan; `onAdded` runs once it exists. */
  add(title: string, onAdded?: () => void): void {
    const plan = this.plan.value();
    if (!plan) return;
    this.runAdd(
      title,
      (trimmed) => this.api.createTask(plan.date, { title: trimmed }),
      'Nie udało się dodać zadania.',
      (created) => {
        this.plan.update(
          (current) =>
            current && {
              ...current,
              exists: true,
              tasks: [...current.tasks, created],
            },
        );
        onAdded?.();
      },
    );
  }

  /**
   * Creates a Zadanie cykliczne ("Powtarzaj…", #124) instead of a one-off and
   * reloads the plan — its occurrence lands there when the Rytm includes the
   * day (materialized on read). `onAdded` runs once the template exists.
   */
  addRecurring(title: string, rhythm: Rhythm, onAdded?: () => void): void {
    this.runAdd(
      title,
      (trimmed) => this.api.createRecurringTask({ title: trimmed, rhythm }),
      'Nie udało się dodać zadania cyklicznego.',
      () => {
        this.plan.reload();
        onAdded?.();
      },
    );
  }

  remove(task: TaskView): void {
    this.run(
      task,
      this.api.removeTask(task.id),
      'Nie udało się usunąć zadania.',
      () =>
        this.plan.update(
          (current) =>
            current && {
              ...current,
              tasks: current.tasks.filter((each) => each.id !== task.id),
            },
        ),
    );
  }

  // endregion

  private update(
    task: TaskView,
    request: UpdateTaskRequest,
    failure: string,
    onSaved?: () => void,
  ): void {
    this.run(
      task,
      this.api.updateTask(task.id, request),
      failure,
      (updated) => {
        this.plan.update(
          (current) =>
            current && {
              ...current,
              tasks: replaceTask(current.tasks, updated),
            },
        );
        onSaved?.();
      },
    );
  }

  /** One add at a time, of a non-blank title; `adding` covers the request. */
  private runAdd<Result>(
    title: string,
    create: (trimmed: string) => Observable<Result>,
    failure: string,
    onSuccess: (result: Result) => void,
  ): void {
    const trimmed = title.trim();
    if (trimmed === '' || this.adding()) return;
    this.adding.set(true);
    this.error.set(null);
    create(trimmed).subscribe({
      next: (result) => {
        this.adding.set(false);
        onSuccess(result);
      },
      error: (error: unknown) => {
        this.error.set(apiErrorMessage(error, failure));
        this.adding.set(false);
      },
    });
  }

  private run<Result>(
    task: TaskView,
    request: Observable<Result>,
    failure: string,
    onSuccess: (result: Result) => void,
  ): void {
    if (this.busyIds().has(task.id)) return;
    this.busyIds.update((ids) => new Set(ids).add(task.id));
    this.error.set(null);
    request.subscribe({
      next: (result) => {
        this.release(task.id);
        onSuccess(result);
      },
      error: (error: unknown) => {
        this.release(task.id);
        this.error.set(apiErrorMessage(error, failure));
      },
    });
  }

  private release(taskId: string): void {
    this.busyIds.update((ids) => {
      const next = new Set(ids);
      next.delete(taskId);
      return next;
    });
  }
}
