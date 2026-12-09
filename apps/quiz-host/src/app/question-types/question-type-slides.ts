import { Type } from '@angular/core';
import { QuestionContentByType, QuestionType } from '@lifehub/quiz-contract';
import { CareerSlide } from './career-slide';
import { CommonClubSlide } from './common-club-slide';
import { HeadlineQuestionSlide } from './headline-question-slide';
import { LineupsSlide } from './lineups-slide';
import { ListAnswersSlide } from './list-answers-slide';
import { MultipleChoiceSlide } from './multiple-choice-slide';
import { QuestionTypeSlide } from './question-type-slide';
import { StatisticsSlide } from './statistics-slide';
import { TrophiesSlide } from './trophies-slide';

/** Typ → komponent slajdu. Nowy typ w kontrakcie bez wpisu tutaj nie przejdzie kompilacji (#131). */
export const QUESTION_TYPE_SLIDES = {
  'kim-jestem': HeadlineQuestionSlide,
  otwarte: HeadlineQuestionSlide,
  abc: MultipleChoiceSlide,
  wymien: ListAnswersSlide,
  'wspolny-klub': CommonClubSlide,
  trofea: TrophiesSlide,
  wojaze: CareerSlide,
  statystyki: StatisticsSlide,
  sklady: LineupsSlide,
} satisfies {
  [Key in QuestionType]: Type<QuestionTypeSlide<QuestionContentByType[Key]>>;
};

/** Etykieta typu nad treścią slajdu pytania. */
export const QUESTION_TYPE_LABELS = {
  'kim-jestem': 'Kim jestem?',
  otwarte: 'Pytanie',
  abc: 'A, B czy C?',
  wymien: 'Wymień',
  'wspolny-klub': 'Wspólny klub',
  trofea: 'Czyja lista trofeów?',
  wojaze: 'Wojaże',
  statystyki: 'Czyje to statystyki?',
  sklady: 'Uzupełnij składy',
} satisfies Record<QuestionType, string>;

/** Typy z dużym materiałem (boisko, tabela, lista) dostają węższe marginesy slajdu. */
export const WIDE_QUESTION_TYPES: readonly QuestionType[] = [
  'sklady',
  'statystyki',
  'trofea',
];
