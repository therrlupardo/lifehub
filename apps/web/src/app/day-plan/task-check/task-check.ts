import {
  Component,
  computed,
  input,
  output,
  ViewEncapsulation,
} from '@angular/core';
import type { TaskStatus } from '@lifehub/domain';

/**
 * The round check of a Zadanie (prototype #106): empty while to do, filled
 * with a tick when done, dashed with a dash when Pominięte. Clicking asks the
 * parent to tick or untick — it never changes the status by itself.
 */
@Component({
  selector: 'lh-task-check',
  template: `
    <button
      type="button"
      class="lh-task-check"
      [class.lh-task-check--done]="status() === 'done'"
      [class.lh-task-check--skipped]="status() === 'skipped'"
      [disabled]="disabled() || lockedReason() !== null"
      [attr.aria-pressed]="status() === 'done'"
      [attr.aria-label]="label()"
      [title]="label()"
      (click)="toggled.emit()"
      data-testid="task-check"
    >
      @switch (status()) {
        @case ('done') {
          <i class="pi pi-check" aria-hidden="true"></i>
        }
        @case ('skipped') {
          <i class="pi pi-minus" aria-hidden="true"></i>
        }
        @case ('todo') {}
      }
    </button>
  `,
  styleUrl: './task-check.scss',
  encapsulation: ViewEncapsulation.None,
})
export class TaskCheck {
  readonly status = input.required<TaskStatus>();
  /** Title of the Zadanie, for the accessible name. */
  readonly taskTitle = input.required<string>();
  readonly disabled = input(false);
  /**
   * Why the check cannot be changed (e.g. the Odwołanie was done that day) —
   * replaces the action in the accessible name and tooltip.
   */
  readonly lockedReason = input<string | null>(null);

  readonly toggled = output<void>();

  protected readonly label = computed(() => {
    const reason = this.lockedReason();
    if (reason) return `${this.taskTitle()} — ${reason}`;
    return this.status() === 'done'
      ? `Odznacz: ${this.taskTitle()}`
      : `Zrobione: ${this.taskTitle()}`;
  });
}
