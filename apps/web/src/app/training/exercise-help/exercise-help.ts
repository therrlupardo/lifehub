import {
  Component,
  computed,
  input,
  linkedSignal,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { isHttpUrl, type Exercise } from '@lifehub/domain';
import { ButtonModule } from 'primeng/button';
import { Dialog } from 'primeng/dialog';

/** The external "how to do it" link of the help view. */
interface HelpLink {
  href: string;
  label: string;
  icon: string;
}

/** The exercise's own help page, or — when it has none — an honest video search. */
function helpLinkOf(exercise: Exercise): HelpLink {
  const own = exercise.helpUrl?.trim();
  if (own && isHttpUrl(own)) {
    return {
      href: own,
      label: 'Otwórz instrukcję',
      icon: 'pi pi-external-link',
    };
  }
  const query = encodeURIComponent(`${exercise.name} ćwiczenie`);
  return {
    href: `https://www.youtube.com/results?search_query=${query}`,
    label: 'Szukaj filmu z instrukcją',
    icon: 'pi pi-youtube',
  };
}

/**
 * "Jak to zrobić?" — a help dialog for one exercise: its name, every photo
 * from `media`, the step-by-step `description` (one step per line, as the
 * library stores it) and an external link (the exercise's `helpUrl`, else a
 * YouTube search for its name). Opened from the session-start list, the
 * exercise picker and the player; the host passes the exercise to show and
 * clears it on `closed`. With `editable`, an "Edytuj" button asks the host to
 * open the exercise form.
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

  /** Photo URLs that failed to load — reset per exercise, hidden instead of broken. */
  private readonly brokenImages = linkedSignal<Exercise | null, string[]>({
    source: this.exercise,
    computation: () => [],
  });

  protected readonly photos = computed(() => {
    const broken = this.brokenImages();
    return (this.exercise()?.media ?? []).filter(
      (image) => !broken.includes(image),
    );
  });

  /** The description split into steps — one per non-empty line. */
  protected readonly steps = computed(() =>
    (this.exercise()?.description ?? '')
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line !== ''),
  );

  protected readonly link = computed(() => {
    const exercise = this.exercise();
    return exercise ? helpLinkOf(exercise) : null;
  });

  protected onImageError(image: string): void {
    console.warn(`[training] exercise photo failed to load — hiding ${image}`);
    this.brokenImages.update((broken) => [...broken, image]);
  }

  protected onVisibleChange(visible: boolean): void {
    if (!visible) this.closed.emit();
  }

  protected requestEdit(): void {
    const exercise = this.exercise();
    if (exercise) this.edit.emit(exercise);
  }
}
