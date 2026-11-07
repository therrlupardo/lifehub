import {
  Component,
  computed,
  input,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { isHttpUrl, type Exercise } from '@lifehub/domain';
import { ButtonModule } from 'primeng/button';
import { Dialog } from 'primeng/dialog';

/**
 * "Jak to zrobić?" — a help dialog for one exercise: its name, the
 * step-by-step `description` (one step per line, as the library stores it)
 * and — only when the exercise has an explicit `helpUrl` — an "Otwórz
 * instrukcję" link. No generated links: a search for the name suggests
 * unrelated exercises. Opened from the session-start list, the exercise picker
 * and the player; the host passes the exercise to show and clears it on
 * `closed`. With `editable`, an "Edytuj" button asks the host to open the
 * exercise form.
 */
@Component({
  selector: 'lh-exercise-help',
  imports: [ButtonModule, Dialog],
  templateUrl: './exercise-help.html',
  styleUrl: './exercise-help.scss',
  encapsulation: ViewEncapsulation.None,
})
export class ExerciseHelp {
  /** The exercise to explain; `null` keeps the dialog closed. */
  readonly exercise = input<Exercise | null>(null);
  /** Shows an "Edytuj" action that emits `edit`. */
  readonly editable = input(false);

  readonly closed = output<void>();
  readonly edit = output<Exercise>();

  protected readonly visible = computed(() => this.exercise() !== null);

  /** The description split into steps — one per non-empty line. */
  protected readonly steps = computed(() =>
    (this.exercise()?.description ?? '')
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line !== ''),
  );

  /** The exercise's own instruction page, or `null` when it has none. */
  protected readonly helpUrl = computed(() => {
    const own = this.exercise()?.helpUrl?.trim();
    return own && isHttpUrl(own) ? own : null;
  });

  protected onVisibleChange(visible: boolean): void {
    if (!visible) this.closed.emit();
  }

  protected requestEdit(): void {
    const exercise = this.exercise();
    if (exercise) this.edit.emit(exercise);
  }
}
