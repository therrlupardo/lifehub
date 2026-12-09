import {
  ChangeDetectionStrategy,
  Component,
  computed,
  signal,
} from '@angular/core';

const STAGE_WIDTH = 1920;
const STAGE_HEIGHT = 1080;

/** Scena 16:9 o stałym rozmiarze 1920×1080, skalowana do okna z czarnymi pasami. */
@Component({
  selector: 'quiz-stage',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="stage" [style.transform]="transform()">
    <ng-content />
  </div>`,
  styles: `
    :host {
      position: fixed;
      inset: 0;
      background: var(--quiz-letterbox);
      /* Przewinięcia i stuknięcia obsługuje ekran quizu — bez przewijania, zoomu i zaznaczania. */
      touch-action: none;
      user-select: none;
      -webkit-user-select: none;
      -webkit-touch-callout: none;
    }

    .stage {
      position: absolute;
      left: 50%;
      top: 50%;
      width: 1920px;
      height: 1080px;
      transform-origin: center;
      background: var(--quiz-bg);
      overflow: hidden;
    }
  `,
  host: {
    '(window:resize)': 'measureWindow()',
  },
})
export class Stage {
  private readonly windowSize = signal({
    width: window.innerWidth,
    height: window.innerHeight,
  });

  protected readonly transform = computed(() => {
    const { width, height } = this.windowSize();
    const scale = Math.min(width / STAGE_WIDTH, height / STAGE_HEIGHT);
    return `translate(-50%, -50%) scale(${scale})`;
  });

  protected measureWindow(): void {
    this.windowSize.set({
      width: window.innerWidth,
      height: window.innerHeight,
    });
  }
}
