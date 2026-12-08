import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { ListAnswersContent } from '@lifehub/quiz-contract';
import { QuestionTypeSlide } from './question-type-slide';

const SINGLE_COLUMN_LIMIT = 8;

/** Wymień (#133): bez osobnej liczby — numeracja pokazuje, ile jest pozycji; powyżej 8 dwie kolumny. */
@Component({
  selector: 'quiz-list-answers-slide',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="question-text" [class.question-text--small]="revealed()">
      {{ prompt() }}
    </p>
    @if (revealed()) {
      <ol
        class="answers"
        [class.answers--two-columns]="twoColumns()"
        [style.grid-template-rows]="rowTemplate()"
      >
        @for (answer of content().answers; track $index) {
          <li class="answers__item">
            <span class="answers__number">{{ $index + 1 }}.</span>{{ answer }}
          </li>
        }
      </ol>
    } @else if (content().required; as required) {
      <p class="quiz-hint">Wystarczy wymienić: {{ required }}</p>
    }
  `,
  styles: `
    :host {
      display: contents;
    }

    .answers {
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin: 0;
      padding: 0;
      list-style: none;
      font-size: 54px;
      font-weight: 650;

      &--two-columns {
        display: grid;
        grid-template-columns: 1fr 1fr;
        grid-auto-flow: column;
        gap: 6px 60px;
        font-size: 44px;
      }
    }

    .answers__item {
      display: flex;
      gap: 24px;
      align-items: baseline;
    }

    .answers__number {
      color: var(--quiz-good);
      font-weight: 800;
      min-width: 70px;
    }
  `,
})
export class ListAnswersSlide implements QuestionTypeSlide<ListAnswersContent> {
  readonly content = input.required<ListAnswersContent>();
  readonly prompt = input.required<string>();
  readonly revealed = input(false);

  protected readonly twoColumns = computed(
    () => this.content().answers.length > SINGLE_COLUMN_LIMIT,
  );
  protected readonly rowTemplate = computed(() =>
    this.twoColumns()
      ? `repeat(${Math.ceil(this.content().answers.length / 2)}, auto)`
      : null,
  );
}
