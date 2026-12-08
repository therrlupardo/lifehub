import { TypedContent } from './question-content';

// Odpowiedź `GET /api/quizzes/:slug` — cały quiz jednym żądaniem (#138).

/** Pola pytania niezależne od typu. */
export interface QuestionHeaderDto {
  id: string;
  /** Polecenie pytania. */
  prompt: string;
  /** Etykieta punktacji, np. „1 pkt za każde 2 nazwiska”. */
  scoring: string;
  points: number;
  /** Adres zdjęcia na slajdzie pytania (`questionImageUrl`). */
  image?: string;
  /** Adres zdjęcia na slajdzie odpowiedzi; bez niego odpowiedź pokazuje zdjęcie pytania. */
  answerImage?: string;
}

/** Pytanie, którego `content` przeszedł walidację. */
export type ValidQuestionDto = QuestionHeaderDto &
  TypedContent & { invalid?: false };

/** Pytanie z błędnymi danymi typu — front pokazuje slajd „Błędne dane pytania”. */
export interface InvalidQuestionDto extends QuestionHeaderDto {
  type: string;
  invalid: true;
  errors: string[];
}

export type QuestionDto = ValidQuestionDto | InvalidQuestionDto;

export interface SectionDto {
  /** Numer sekcji od 1, w kolejności grania. */
  number: number;
  name: string;
  questions: QuestionDto[];
}

export interface QuizDto {
  slug: string;
  title: string;
  /** Data quizu `RRRR-MM-DD` albo null. */
  date: string | null;
  /** Nadtytuł nad tytułem na ekranie startowym. */
  eyebrow: string | null;
  sections: SectionDto[];
}
