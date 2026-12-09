import { httpResource } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { QuizDto, SectionDto } from '@lifehub/quiz-contract';
import { map } from 'rxjs';
import { Overview } from '../frames/overview';
import { QuestionFrame } from '../frames/question-frame';
import { TitleFrame } from '../frames/title-frame';
import { Stage } from '../stage/stage';
import { polishPlural } from './polish-text';
import { classifySlideGesture } from './slide-gesture';
import { buildSlides, findSlideIndex, sectionStartIndex } from './slides';

const CURSOR_HIDE_DELAY_MS = 2000;

/**
 * Ekran prowadzącego pod `/<slug>/…`: pobiera cały quiz raz przy wejściu (słaby internet w domku),
 * potem nawiguje bez sieci. Pozycja jest w adresie, więc odświeżenie zostaje na slajdzie (#138).
 */
@Component({
  selector: 'quiz-screen',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Stage, TitleFrame, QuestionFrame, Overview],
  templateUrl: './quiz-screen.html',
  styleUrl: './quiz-screen.scss',
  host: {
    '[class.quiz-screen--cursor-hidden]': 'cursorHidden()',
    '(document:keydown)': 'onKeydown($event)',
    '(document:mousemove)': 'showCursor()',
  },
})
export class QuizScreen {
  private readonly router = inject(Router);
  private readonly title = inject(Title);

  // region adres
  private readonly segments = toSignal(
    inject(ActivatedRoute).url.pipe(
      map((segments) => segments.map((segment) => segment.path)),
    ),
    { initialValue: [] as string[] },
  );
  protected readonly slug = computed(() => this.segments()[0] ?? '');
  private readonly path = computed(() => this.segments().slice(1));
  // endregion

  // region quiz i przebieg
  protected readonly quiz = httpResource<QuizDto>(
    () => `/api/quizzes/${encodeURIComponent(this.slug())}`,
  );
  protected readonly slides = computed(() =>
    this.quiz.hasValue() ? buildSlides(this.quiz.value()) : [],
  );
  protected readonly position = computed(() =>
    findSlideIndex(this.slides(), this.path()),
  );
  protected readonly slide = computed(() => this.slides()[this.position()]);

  /** Co pokazać: wczytywanie, brak quizu/pozycji, błąd sieci albo slajd. */
  protected readonly state = computed(() => {
    if (this.quiz.isLoading()) {
      return 'loading';
    }
    const error = this.quiz.error();
    if (error) {
      return isNotFound(error) ? 'not-found' : 'error';
    }
    return this.slide() ? 'slide' : 'not-found';
  });

  /** Slajd pytania albo odpowiedzi — rysuje go rama z komponentem typu. */
  protected readonly questionSlide = computed(() => {
    const slide = this.slide();
    return slide?.kind === 'question' || slide?.kind === 'answer'
      ? slide
      : null;
  });

  /** Ekran ramowy: start, okładka sekcji, „Odkładamy długopisy”, koniec. */
  protected readonly titleFrame = computed((): TitleFrameView | null => {
    const slide = this.slide();
    if (!slide || !this.quiz.hasValue()) {
      return null;
    }
    const quiz = this.quiz.value();
    switch (slide.kind) {
      case 'start':
        return {
          eyebrow: quiz.eyebrow,
          title: quiz.title,
          subtitle: null,
          tone: 'default',
        };
      case 'cover':
        return {
          eyebrow: `Sekcja ${slide.section.number} z ${quiz.sections.length}`,
          title: null,
          subtitle: `${questionsLabel(slide.section.questions.length)} · ${pointsLabel(sectionPoints(slide.section))} do zdobycia`,
          tone: 'default',
        };
      case 'answers-turn':
        return {
          eyebrow: slide.section.name,
          title: 'Odkładamy długopisy',
          subtitle: 'Teraz odpowiedzi — wymieńcie się kartkami',
          tone: 'answers',
        };
      case 'end': {
        const questionCount = quiz.sections.reduce(
          (sum, section) => sum + section.questions.length,
          0,
        );
        return {
          eyebrow: 'Koniec',
          title: 'Liczymy punkty!',
          subtitle: `${sectionsLabel(quiz.sections.length)} · ${questionsLabel(questionCount)}`,
          tone: 'default',
        };
      }
      case 'question':
      case 'answer':
        return null;
    }
  });
  // endregion

  // region sterowanie
  protected readonly overviewOpen = signal(false);
  protected readonly cursorHidden = signal(false);
  private cursorTimer: ReturnType<typeof setTimeout> | undefined;
  private pointerStart: { x: number; y: number; time: number } | null = null;
  // endregion

  constructor() {
    effect(() => {
      const error = this.quiz.error();
      if (error && !isNotFound(error)) {
        console.warn('Nie udało się wczytać quizu', error);
      }
    });
    effect(() => {
      this.title.setTitle(
        this.quiz.hasValue() ? this.quiz.value().title : 'Quiz',
      );
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(this.cursorTimer));
    this.showCursor();
  }

  protected goTo(position: number): void {
    const slides = this.slides();
    if (slides.length === 0) {
      return;
    }
    const target = slides[Math.min(slides.length - 1, Math.max(0, position))];
    this.overviewOpen.set(false);
    void this.router.navigate(['/', this.slug(), ...target.path]);
  }

  protected onKeydown(event: KeyboardEvent): void {
    switch (event.key) {
      case 'Escape':
      case 'g':
        this.overviewOpen.update((open) => !open);
        return;
      case 'f':
        toggleFullscreen();
        return;
    }
    if (this.state() !== 'slide') {
      return;
    }
    switch (event.key) {
      case 'ArrowRight':
      case 'PageDown':
      case ' ':
      case 'Enter':
        event.preventDefault();
        this.goTo(this.position() + 1);
        break;
      case 'ArrowLeft':
      case 'PageUp':
      case 'Backspace':
        event.preventDefault();
        this.goTo(this.position() - 1);
        break;
      case 'Home':
        event.preventDefault();
        this.goTo(sectionStartIndex(this.slides(), this.position()));
        break;
    }
  }

  // region dotyk i klik
  protected onPointerDown(event: PointerEvent): void {
    if (!event.isPrimary || event.button !== 0) {
      return;
    }
    this.pointerStart = {
      x: event.clientX,
      y: event.clientY,
      time: event.timeStamp,
    };
  }

  protected onPointerUp(event: PointerEvent): void {
    const start = this.pointerStart;
    this.pointerStart = null;
    if (!start || !event.isPrimary) {
      return;
    }
    const gesture = classifySlideGesture({
      startX: start.x,
      startY: start.y,
      endX: event.clientX,
      endY: event.clientY,
      durationMs: event.timeStamp - start.time,
      viewportWidth: window.innerWidth,
    });
    switch (gesture) {
      case 'overview':
        this.overviewOpen.set(true);
        break;
      case 'next':
      case 'previous':
        if (this.state() === 'slide') {
          this.goTo(this.position() + (gesture === 'next' ? 1 : -1));
        }
        break;
    }
  }

  protected onPointerCancel(): void {
    this.pointerStart = null;
  }
  // endregion

  protected showCursor(): void {
    this.cursorHidden.set(false);
    clearTimeout(this.cursorTimer);
    this.cursorTimer = setTimeout(
      () => this.cursorHidden.set(true),
      CURSOR_HIDE_DELAY_MS,
    );
  }
}

interface TitleFrameView {
  eyebrow: string | null;
  title: string | null;
  subtitle: string | null;
  tone: 'default' | 'answers';
}

function sectionsLabel(count: number): string {
  return `${count} ${polishPlural(count, 'sekcja', 'sekcje', 'sekcji')}`;
}

function questionsLabel(count: number): string {
  return `${count} ${polishPlural(count, 'pytanie', 'pytania', 'pytań')}`;
}

function pointsLabel(count: number): string {
  return `${count} ${polishPlural(count, 'punkt', 'punkty', 'punktów')}`;
}

function sectionPoints(section: SectionDto): number {
  return section.questions.reduce((sum, question) => sum + question.points, 0);
}

function isNotFound(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'status' in error &&
    error.status === 404
  );
}

function toggleFullscreen(): void {
  if (document.fullscreenElement) {
    void document.exitFullscreen();
    return;
  }
  document.documentElement
    .requestFullscreen()
    .catch((error: unknown) => console.warn('Pełny ekran niedostępny', error));
}
