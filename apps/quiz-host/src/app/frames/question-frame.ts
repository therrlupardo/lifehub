import { NgComponentOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  Type,
} from '@angular/core';
import { isQuestionType } from '@lifehub/quiz-contract';
import {
  QUESTION_TYPE_LABELS,
  QUESTION_TYPE_SLIDES,
  WIDE_QUESTION_TYPES,
} from '../question-types/question-type-slides';
import { QuestionSlide } from '../quiz/slides';

/**
 * Rama slajdu „Transmisja” (#132): lewa szyna z numerami pytań sekcji i trybem Pyt./Odp., nad treścią
 * etykieta typu (na odpowiedzi „Odpowiedź” na zielono) i punktacji. Treść rysuje komponent typu.
 */
@Component({
  selector: 'quiz-question-frame',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgComponentOutlet],
  templateUrl: './question-frame.html',
  styleUrl: './question-frame.scss',
})
export class QuestionFrame {
  readonly slide = input.required<QuestionSlide>();

  protected readonly answer = computed(() => this.slide().kind === 'answer');

  /** Zdjęcie pytania; na odpowiedzi jej własne, a bez niego to samo co na pytaniu. */
  protected readonly image = computed(() => {
    const { question } = this.slide();
    return this.answer()
      ? (question.answerImage ?? question.image)
      : question.image;
  });

  protected readonly cells = computed(() => {
    const { section, index } = this.slide();
    return section.questions.map((_, cellIndex) => ({
      number: cellIndex + 1,
      current: cellIndex === index,
      done: cellIndex < index,
    }));
  });

  protected readonly view = computed(() => {
    const { question } = this.slide();
    if (question.invalid || !isQuestionType(question.type)) {
      return {
        kind: 'invalid' as const,
        label: 'Błędne dane pytania',
        errors: question.invalid ? question.errors : [],
        wide: false,
      };
    }
    return {
      kind: 'valid' as const,
      label: QUESTION_TYPE_LABELS[question.type],
      // Mapa typów pilnuje zgodności komponentu z `content`; outlet przyjmuje dowolny komponent.
      component: QUESTION_TYPE_SLIDES[question.type] as Type<unknown>,
      inputs: {
        content: question.content,
        prompt: question.prompt,
        revealed: this.answer(),
      },
      wide: WIDE_QUESTION_TYPES.includes(question.type),
    };
  });
}
