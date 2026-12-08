import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Ekran ramowy (#132): start, okładka sekcji, „Odkładamy długopisy”, koniec i komunikaty. */
@Component({
  selector: 'quiz-title-frame',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (eyebrow(); as eyebrow) {
      <div class="eyebrow">{{ eyebrow }}</div>
    }
    @if (title(); as title) {
      <h1 class="title">{{ title }}</h1>
    }
    @if (subtitle(); as subtitle) {
      <h2 class="subtitle">{{ subtitle }}</h2>
    }
    <ng-content />
  `,
  styles: `
    :host {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 36px;
      padding: 0 120px;
      text-align: center;
    }

    :host(.title-frame--answers) {
      background: var(--quiz-good-soft);

      .title,
      .eyebrow {
        color: var(--quiz-good);
      }
    }

    .eyebrow {
      font-size: 40px;
      letter-spacing: 0.3em;
      text-transform: uppercase;
      color: var(--quiz-accent-ink);
      font-weight: 800;
    }

    .title {
      margin: 0;
      font-size: 140px;
      font-weight: 850;
      letter-spacing: -0.02em;
      line-height: 1;
      text-wrap: balance;
    }

    .subtitle {
      margin: 0;
      font-size: 64px;
      color: var(--quiz-muted);
      font-weight: 600;
    }
  `,
  host: { '[class.title-frame--answers]': "tone() === 'answers'" },
})
export class TitleFrame {
  readonly eyebrow = input<string | null>(null);
  readonly title = input<string | null>(null);
  readonly subtitle = input<string | null>(null);
  readonly tone = input<'default' | 'answers'>('default');
}
