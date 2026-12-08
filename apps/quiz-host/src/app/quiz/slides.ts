import { QuestionDto, QuizDto, SectionDto } from '@lifehub/quiz-contract';

// Przebieg quizu (#132): start → [okładka sekcji → pytania → „Odkładamy długopisy” → odpowiedzi]
// × sekcje → koniec. Każdy slajd ma swoją ścieżkę pod `/<slug>`, więc odświeżenie nie cofa na start.

export const ANSWERS_SEGMENT = 'odp';
export const END_SEGMENT = 'koniec';

interface SlideBase {
  /** Segmenty adresu po slugu, np. `['2', 'odp', '5']`. */
  path: string[];
}

export interface QuestionSlide extends SlideBase {
  kind: 'question' | 'answer';
  section: SectionDto;
  /** Indeks pytania w sekcji, od 0. */
  index: number;
  question: QuestionDto;
}

export type Slide =
  | (SlideBase & { kind: 'start' })
  | (SlideBase & { kind: 'cover'; section: SectionDto })
  | QuestionSlide
  | (SlideBase & { kind: 'answers-turn'; section: SectionDto })
  | (SlideBase & { kind: 'end' });

export function buildSlides(quiz: QuizDto): Slide[] {
  const slides: Slide[] = [{ kind: 'start', path: [] }];
  for (const section of quiz.sections) {
    const sectionSegment = String(section.number);
    slides.push({ kind: 'cover', section, path: [sectionSegment] });
    section.questions.forEach((question, index) =>
      slides.push({
        kind: 'question',
        section,
        index,
        question,
        path: [sectionSegment, String(index + 1)],
      }),
    );
    slides.push({
      kind: 'answers-turn',
      section,
      path: [sectionSegment, ANSWERS_SEGMENT],
    });
    section.questions.forEach((question, index) =>
      slides.push({
        kind: 'answer',
        section,
        index,
        question,
        path: [sectionSegment, ANSWERS_SEGMENT, String(index + 1)],
      }),
    );
  }
  slides.push({ kind: 'end', path: [END_SEGMENT] });
  return slides;
}

/** Indeks slajdu o danej ścieżce albo -1, gdy takiej pozycji w quizie nie ma. */
export function findSlideIndex(slides: Slide[], path: string[]): number {
  const wanted = path.join('/');
  return slides.findIndex((slide) => slide.path.join('/') === wanted);
}

/** Home: początek sekcji (okładka) albo początek jej odpowiedzi. */
export function sectionStartIndex(slides: Slide[], position: number): number {
  const slide = slides[position];
  switch (slide.kind) {
    case 'start':
    case 'end':
      return 0;
    case 'answer':
      return slides.findIndex(
        (candidate) =>
          candidate.kind === 'answers-turn' &&
          candidate.section === slide.section,
      );
    case 'cover':
    case 'question':
    case 'answers-turn':
      return slides.findIndex(
        (candidate) =>
          candidate.kind === 'cover' && candidate.section === slide.section,
      );
  }
}
