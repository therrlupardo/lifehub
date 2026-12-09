import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { TrophiesContent } from '@lifehub/quiz-contract';
import { AnswerHeadline } from '../shared/answer-headline';
import { QuestionTypeSlide } from './question-type-slide';

const SINGLE_COLUMN_LIMIT = 8;

/** Czyja lista trofeów (#136): kafle trofeum + sezony, w kolejności autora; odpowiedź nad listą. */
@Component({
  selector: 'quiz-trophies-slide',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AnswerHeadline],
  template: `
    @if (revealed()) {
      <quiz-answer-headline [answer]="content().answer" [compact]="true" />
    } @else {
      <p class="question-text">{{ prompt() }}</p>
    }
    <ul
      class="trophies"
      [class.trophies--two-columns]="twoColumns()"
      [style.grid-template-rows]="rowTemplate()"
    >
      @for (entry of content().trophies; track $index) {
        <li class="trophies__entry">
          <span>{{ entry.trophy }}</span>
          <span class="trophies__seasons">{{ entry.seasons.join(', ') }}</span>
        </li>
      }
    </ul>
  `,
  styles: `
    :host {
      display: contents;
    }

    .trophies {
      display: grid;
      gap: 14px 60px;
      align-content: start;
      margin: 0;
      padding: 0;
      list-style: none;

      &--two-columns {
        grid-template-columns: 1fr 1fr;
        grid-auto-flow: column;

        .trophies__entry {
          font-size: 40px;
          padding: 10px 26px;
        }
      }
    }

    .trophies__entry {
      display: flex;
      justify-content: space-between;
      gap: 40px;
      font-size: 46px;
      font-weight: 650;
      padding: 14px 30px;
      background: var(--quiz-surface);
      border: 2px solid var(--quiz-line);
      border-radius: 14px;
    }

    .trophies__seasons {
      color: var(--quiz-accent-ink);
      font-weight: 800;
      white-space: nowrap;
    }
  `,
})
export class TrophiesSlide implements QuestionTypeSlide<TrophiesContent> {
  readonly content = input.required<TrophiesContent>();
  readonly prompt = input.required<string>();
  readonly revealed = input(false);

  protected readonly twoColumns = computed(
    () => this.content().trophies.length > SINGLE_COLUMN_LIMIT,
  );
  protected readonly rowTemplate = computed(() =>
    this.twoColumns()
      ? `repeat(${Math.ceil(this.content().trophies.length / 2)}, auto)`
      : null,
  );
}
