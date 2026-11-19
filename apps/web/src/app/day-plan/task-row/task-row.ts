import {
  Component,
  computed,
  input,
  output,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { TaskRefView, TaskView } from '@lifehub/domain';
import { ButtonModule } from 'primeng/button';
import { TextareaModule } from 'primeng/textarea';
import { TaskCheck } from '../task-check/task-check';

/** What the user may do with a Zadanie on the day it belongs to. */
export interface TaskRowPermissions {
  /** Tick / untick with the round check. */
  tick: boolean;
  /** Pominąć / przywrócić (only today — a past day is Pominięte by itself). */
  skip: boolean;
  /** Edit the note and remove the Zadanie (false on a past day). */
  edit: boolean;
}

/**
 * What the Odwołanie action does: `link` opens its object (the routine start
 * screen), `preview` asks the host to show it read-only without leaving.
 */
type TaskRowRefAction = 'link' | 'preview';

/**
 * One Zadanie on the day plan screen: the round check, the title with its
 * kind (Zadanie cykliczne, Nadrobienie), its Odwołanie (#125) and a note
 * preview, then "otwórz" (or "podgląd", with `refAction: 'preview'`) for an
 * Odwołanie and a skip / restore action. A
 * Zadanie whose Odwołanie was done that day reads done and its check is
 * locked — the finished session wins over a manual untick (decision #103). Tapping the title unfolds the note — editable together with
 * removal when `permissions.edit`, read-only otherwise. The row only asks;
 * the parent talks to the API.
 */
@Component({
  // Rows go in a `role="list"` container.
  selector: 'lh-task-row',
  imports: [ButtonModule, RouterLink, TaskCheck, TextareaModule],
  templateUrl: './task-row.html',
  styleUrl: './task-row.scss',
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'lh-task-row',
    role: 'listitem',
    '[class.lh-task-row--expanded]': 'expanded()',
    '[attr.data-testid]': "'task-row-' + task().id",
  },
})
export class TaskRow {
  readonly task = input.required<TaskView>();
  readonly permissions = input.required<TaskRowPermissions>();
  /** A change of this Zadanie is on its way — controls wait. */
  readonly busy = input(false);
  /** Link to the Odwołanie's object (default) or emit `refPreviewed`. */
  readonly refAction = input<TaskRowRefAction>('link');

  readonly toggled = output<void>();
  readonly skipToggled = output<void>();
  readonly noteSaved = output<string>();
  /** Carries the click, so the parent can anchor a confirmation to it. */
  readonly removed = output<Event>();
  /** The Odwołanie to preview, with `refAction: 'preview'`. */
  readonly refPreviewed = output<TaskRefView>();

  protected readonly expanded = signal(false);
  protected readonly noteDraft = signal('');

  /** Why the check is locked: the Odwołanie's routine was done that day. */
  protected readonly refDoneReason = computed(() =>
    this.task().ref?.done ? 'odhaczone samo: rutyna ukończona tego dnia' : null,
  );

  protected readonly noteChanged = computed(
    () => this.noteDraft().trim() !== (this.task().note ?? ''),
  );

  protected toggleDetails(): void {
    if (!this.expanded()) this.noteDraft.set(this.task().note ?? '');
    this.expanded.update((expanded) => !expanded);
  }

  /** Called by the parent once the note is saved — folds the row back. */
  collapse(): void {
    this.expanded.set(false);
  }
}
