import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { isQuestionType, QuizDto } from '@lifehub/quiz-contract';
import { QUESTION_TYPE_LABELS } from '../question-types/question-type-slides';
import {
  ANSWERS_SEGMENT,
  END_SEGMENT,
  findSlideIndex,
  Slide,
} from '../quiz/slides';

interface OverviewButton {
  label: string;
  position: number;
  current: boolean;
}

/** Przegląd pod Esc (#132): skok do dowolnego slajdu, widzi go tylko prowadzący. */
@Component({
  selector: 'quiz-overview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet],
  templateUrl: './overview.html',
  styleUrl: './overview.scss',
})
export class Overview {
  readonly quiz = input.required<QuizDto>();
  readonly slides = input.required<Slide[]>();
  readonly position = input.required<number>();
  readonly jump = output<number>();

  protected readonly start = computed(() => this.button('Start', []));
  protected readonly end = computed(() => this.button('Koniec', [END_SEGMENT]));

  protected readonly sections = computed(() =>
    this.quiz().sections.map((section) => {
      const sectionSegment = String(section.number);
      return {
        title: `${section.number}. ${section.name}`,
        questions: [
          this.button('Okładka', [sectionSegment]),
          ...section.questions.map((question, index) =>
            this.button(
              `${index + 1}. ${isQuestionType(question.type) ? QUESTION_TYPE_LABELS[question.type] : question.type}`,
              [sectionSegment, String(index + 1)],
            ),
          ),
        ],
        answers: [
          this.button('Odkładamy długopisy', [sectionSegment, ANSWERS_SEGMENT]),
          ...section.questions.map((_, index) =>
            this.button(`Odp. ${index + 1}`, [
              sectionSegment,
              ANSWERS_SEGMENT,
              String(index + 1),
            ]),
          ),
        ],
      };
    }),
  );

  private button(label: string, path: string[]): OverviewButton {
    const position = findSlideIndex(this.slides(), path);
    return { label, position, current: position === this.position() };
  }
}
