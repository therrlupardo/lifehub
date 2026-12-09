import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { FitText } from './fit-text';

// Rozmiary czcionki odpowiedzi — zgodne z `.answer-main` i `.answer-main--compact` w styles.scss.
const ANSWER_FONT_SIZE = 110;
const COMPACT_ANSWER_FONT_SIZE = 84;
const MIN_ANSWER_FONT_SIZE = 48;

/**
 * Duża zielona odpowiedź z opcjonalnym doprecyzowaniem pod spodem. Długa odpowiedź w wąskiej kolumnie
 * (np. obok zdjęcia) zmniejsza się, zamiast wychodzić poza nią.
 */
@Component({
  selector: 'quiz-answer-headline',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FitText],
  template: `
    <div
      class="answer-main"
      [class.answer-main--compact]="compact()"
      [quizFitText]="answer()"
      [maxFontSize]="maxFontSize()"
      [minFontSize]="minFontSize"
      fitAxis="width"
    >
      {{ answer() }}
    </div>
    @if (detail(); as detail) {
      <div class="answer-detail">{{ detail }}</div>
    }
  `,
  styles: `
    .answer-main {
      min-width: 0;
      overflow: hidden;
    }
  `,
  host: { class: 'answer-headline' },
})
export class AnswerHeadline {
  readonly answer = input.required<string>();
  readonly detail = input<string>();
  readonly compact = input(false);

  protected readonly maxFontSize = computed(() =>
    this.compact() ? COMPACT_ANSWER_FONT_SIZE : ANSWER_FONT_SIZE,
  );
  protected readonly minFontSize = MIN_ANSWER_FONT_SIZE;
}
