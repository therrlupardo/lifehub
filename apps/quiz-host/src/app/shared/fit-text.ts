import {
  Directive,
  ElementRef,
  afterRenderEffect,
  inject,
  input,
} from '@angular/core';

const FONT_STEP = 2;

/**
 * Zmniejsza czcionkę elementu, aż tekst zmieści się w jego wysokości i szerokości (długie „Kim jestem”,
 * #133; długie nazwisko, którego nie da się złamać). Element musi mieć ograniczony rozmiar
 * (np. `flex: 1; min-height: 0; overflow: hidden` albo kolumnę siatki z `min-width: 0`).
 */
@Directive({ selector: '[quizFitText]' })
export class FitText {
  /** Tekst elementu — zmiana uruchamia ponowne dopasowanie. */
  readonly quizFitText = input.required<string>();
  readonly maxFontSize = input(72);
  readonly minFontSize = input(30);
  /**
   * `width` — tylko szerokość, dla elementu o wysokości `auto` (litery i tak wystają tam o kilka
   * pikseli poza niską interlinię, więc sprawdzanie wysokości zmniejszałoby tekst bez potrzeby).
   */
  readonly fitAxis = input<'both' | 'width'>('both');

  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    afterRenderEffect(() => {
      this.quizFitText();
      this.fit(this.maxFontSize(), this.minFontSize());
    });
  }

  private fit(maxFontSize: number, minFontSize: number): void {
    const element = this.element.nativeElement;
    let fontSize = maxFontSize;
    element.style.fontSize = `${fontSize}px`;
    while (this.overflows(element) && fontSize > minFontSize) {
      fontSize -= FONT_STEP;
      element.style.fontSize = `${fontSize}px`;
    }
  }

  private overflows(element: HTMLElement): boolean {
    const overflowsWidth =
      element.scrollWidth > element.clientWidth + FONT_STEP;
    const overflowsHeight =
      element.scrollHeight > element.clientHeight + FONT_STEP;
    return this.fitAxis() === 'width'
      ? overflowsWidth
      : overflowsWidth || overflowsHeight;
  }
}
