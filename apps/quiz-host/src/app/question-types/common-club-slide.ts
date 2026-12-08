import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CommonClubContent } from '@lifehub/quiz-contract';
import { AnswerHeadline } from '../shared/answer-headline';
import { QuestionTypeSlide } from './question-type-slide';

/** Wspólny klub (#133): trzy nazwiska w kaflach; na odpowiedzi kafle mniejsze, pod nimi nazwa klubu. */
@Component({
  selector: 'quiz-common-club-slide',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AnswerHeadline],
  template: `
    @if (!revealed()) {
      <p class="question-text">W jakim klubie grali wszyscy trzej?</p>
    }
    <ul class="players" [class.players--compact]="revealed()">
      @for (player of content().players; track $index) {
        <li class="players__card">{{ player }}</li>
      }
    </ul>
    @if (revealed()) {
      <quiz-answer-headline [answer]="content().answer" />
    }
  `,
  styles: `
    :host {
      display: contents;
    }

    .players {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 36px;
      margin: 0;
      padding: 0;
      list-style: none;

      &--compact .players__card {
        padding: 30px;
        font-size: 48px;
      }
    }

    .players__card {
      background: var(--quiz-surface);
      border: 3px solid var(--quiz-line);
      border-radius: 28px;
      padding: 60px 30px;
      text-align: center;
      font-size: 64px;
      font-weight: 750;
      line-height: 1.1;
    }
  `,
})
export class CommonClubSlide implements QuestionTypeSlide<CommonClubContent> {
  readonly content = input.required<CommonClubContent>();
  readonly prompt = input.required<string>();
  readonly revealed = input(false);
}
