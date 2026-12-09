import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { MultipleChoiceContent } from '@lifehub/quiz-contract';
import { QuestionTypeSlide } from './question-type-slide';

const OPTION_LETTERS = 'ABCD';

/**
 * ABC (#133): pionowa lista opcji; na odpowiedzi poprawna zielona, reszta wyszarzona, a przy każdej
 * opcji jej dopisek (np. liczba meczów), jeśli pytanie go ma.
 */
@Component({
  selector: 'quiz-multiple-choice-slide',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="question-text" [class.question-text--small]="revealed()">
      {{ prompt() }}
    </p>
    <ol class="options" [class.options--compact]="compact()">
      @for (option of content().options; track $index) {
        <li
          class="option"
          [class.option--correct]="
            revealed() && $index === content().correctIndex
          "
          [class.option--wrong]="
            revealed() && $index !== content().correctIndex
          "
        >
          <span class="option__letter">{{ letters[$index] }}</span>
          {{ option }}
          @if (revealed() && content().optionDetails; as details) {
            <span class="option__detail">{{ details[$index] }}</span>
          }
        </li>
      }
    </ol>
    @if (revealed() && content().answerDetail; as detail) {
      <div class="answer-detail">{{ detail }}</div>
    }
  `,
  styles: `
    :host {
      display: contents;
    }

    .options {
      display: grid;
      gap: 28px;
      margin: 0;
      padding: 0;
      list-style: none;

      &--compact {
        gap: 18px;

        .option {
          padding: 16px 36px;
          font-size: 52px;
        }

        .option__letter {
          width: 76px;
          height: 76px;
          font-size: 44px;
        }
      }
    }

    .option {
      display: flex;
      align-items: center;
      gap: 36px;
      background: var(--quiz-surface);
      border: 3px solid var(--quiz-line);
      border-radius: 24px;
      padding: 26px 40px;
      font-size: 60px;
      font-weight: 650;

      &--correct {
        border-color: var(--quiz-good);
        background: var(--quiz-good-soft);

        .option__letter {
          background: var(--quiz-good);
          color: var(--quiz-on-good);
        }
      }

      &--wrong {
        opacity: 0.4;
      }
    }

    .option__detail {
      margin-left: auto;
      color: var(--quiz-muted);
      font-weight: 800;
    }

    .option__letter {
      width: 92px;
      height: 92px;
      flex: none;
      border-radius: 50%;
      display: grid;
      place-items: center;
      background: var(--quiz-surface-muted);
      font-size: 52px;
      font-weight: 800;
    }
  `,
})
export class MultipleChoiceSlide implements QuestionTypeSlide<MultipleChoiceContent> {
  readonly content = input.required<MultipleChoiceContent>();
  readonly prompt = input.required<string>();
  readonly revealed = input(false);

  protected readonly letters = OPTION_LETTERS;
  protected readonly compact = computed(
    () => this.revealed() || this.content().options.length > 3,
  );
}
