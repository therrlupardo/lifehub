import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { CareerContent, CareerStint } from '@lifehub/quiz-contract';
import { FitText } from '../shared/fit-text';
import { QuestionTypeSlide } from './question-type-slide';

/**
 * Wojaże (#134): kafle klubów ze strzałkami i latami pobytu, wypożyczenie jako osobny kafel „wyp.”;
 * odpowiedź: nazwisko po lewej, historia obok.
 */
@Component({
  selector: 'quiz-career-slide',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (revealed()) {
      <div class="answer-split">
        <div
          class="answer-main answer-split__name"
          [quizFitText]="content().answer"
          [maxFontSize]="84"
          [minFontSize]="40"
          fitAxis="width"
        >
          {{ content().answer }}
        </div>
        <ng-container *ngTemplateOutlet="career" />
      </div>
    } @else {
      <p class="question-text">{{ prompt() }}</p>
      <ng-container *ngTemplateOutlet="career" />
    }

    <ng-template #career>
      <ol class="career" [style.--chip-font]="chipFont()">
        @for (stint of stints(); track $index) {
          @if (!$first) {
            <li class="career__arrow" aria-hidden="true">
              <i class="pi pi-arrow-right"></i>
            </li>
          }
          <li class="career__chip" [class.career__chip--loan]="stint.loan">
            {{ stint.club }}
            <small>{{ stint.years }}</small>
          </li>
        }
      </ol>
    </ng-template>
  `,
  imports: [NgTemplateOutlet, FitText],
  styles: `
    :host {
      display: contents;
    }

    .career {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 26px 18px;
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .career__chip {
      background: var(--quiz-surface);
      border: 3px solid var(--quiz-line);
      border-radius: 22px;
      padding: 22px 36px;
      font-size: var(--chip-font, 56px);
      font-weight: 750;
      text-align: center;
      line-height: 1.1;

      small {
        display: block;
        font-size: 0.55em;
        color: var(--quiz-muted);
        font-weight: 600;
        margin-top: 6px;
      }

      &--loan {
        border-color: var(--quiz-loan);
        border-style: dashed;

        small {
          color: var(--quiz-loan);
        }
      }
    }

    .career__arrow {
      color: var(--quiz-muted);

      .pi {
        font-size: 40px;
      }
    }

    .answer-split {
      display: grid;
      grid-template-columns: 520px 1fr;
      gap: 60px;
      align-items: center;

      // Nazwisko zmniejsza się do szerokości kolumny (quizFitText), zamiast wchodzić pod kafle.
      &__name {
        min-width: 0;
        overflow: hidden;
      }

      .career {
        gap: 16px 12px;
      }

      .career__chip {
        padding: 14px 24px;
      }

      .career__arrow .pi {
        font-size: 30px;
      }
    }
  `,
})
export class CareerSlide implements QuestionTypeSlide<CareerContent> {
  readonly content = input.required<CareerContent>();
  readonly prompt = input.required<string>();
  readonly revealed = input(false);

  // Na odpowiedzi kafle dzielą ekran z nazwiskiem, więc są mniejsze; długa kariera zmniejsza je dalej.
  protected readonly chipFont = computed(() => {
    const count = this.content().stints.length;
    if (this.revealed()) {
      if (count > 14) {
        return '28px';
      }
      return count > 10 ? '32px' : '40px';
    }
    if (count > 10) {
      return '38px';
    }
    return count > 7 ? '44px' : '56px';
  });

  protected readonly stints = computed(() =>
    this.content().stints.map((stint) => ({
      ...stint,
      years: yearsOf(stint),
    })),
  );
}

/** Lata pobytu „2001–2004”, „2018–” (do dziś), z dopiskiem przy wypożyczeniu. */
function yearsOf(stint: CareerStint): string {
  const years = `${stint.from}–${stint.to ?? ''}`;
  return stint.loan ? `${years} · wyp.` : years;
}
