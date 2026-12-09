import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { OpenQuestionContent, WhoAmIContent } from '@lifehub/quiz-contract';
import { AnswerHeadline } from '../shared/answer-headline';
import { FitText } from '../shared/fit-text';
import { QuestionTypeSlide } from './question-type-slide';

/**
 * Kim jestem i Pytanie otwarte (#133): cały tekst od razu, długi sam się zmniejsza; na odpowiedzi
 * tekst zostaje małą czcionką, a pod nim duża odpowiedź.
 */
@Component({
  selector: 'quiz-headline-question-slide',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AnswerHeadline, FitText],
  template: `
    @if (revealed()) {
      <p
        class="question-text question-text--small question-text--fit prompt"
        [quizFitText]="prompt()"
        [maxFontSize]="42"
        [minFontSize]="24"
      >
        {{ prompt() }}
      </p>
      <quiz-answer-headline
        [answer]="content().answer"
        [detail]="content().answerDetail"
      />
    } @else {
      <p
        class="question-text question-text--fit"
        [quizFitText]="prompt()"
        [maxFontSize]="72"
      >
        {{ prompt() }}
      </p>
    }
  `,
  styles: `
    :host {
      display: contents;
    }

    .question-text--fit {
      display: flex;
      align-items: center;
    }

    .prompt {
      flex: 0 1 auto;
      max-height: 45%;
    }
  `,
})
export class HeadlineQuestionSlide implements QuestionTypeSlide<
  WhoAmIContent | OpenQuestionContent
> {
  readonly content = input.required<WhoAmIContent | OpenQuestionContent>();
  readonly prompt = input.required<string>();
  readonly revealed = input(false);
}
