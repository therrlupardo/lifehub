import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { StatisticsContent } from '@lifehub/quiz-contract';
import { AnswerHeadline } from '../shared/answer-headline';
import { QuestionTypeSlide } from './question-type-slide';

const DENSE_ROWS = 10;

/** Czyje to statystyki (#136): jedna ogólna tabela na pełną szerokość; odpowiedź nad tabelą. */
@Component({
  selector: 'quiz-statistics-slide',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AnswerHeadline],
  template: `
    @if (revealed()) {
      <quiz-answer-headline
        [answer]="content().answer"
        [detail]="content().answerDetail"
        [compact]="true"
      />
    } @else {
      <p class="question-text">{{ prompt() }}</p>
    }
    <table class="stats" [class.stats--dense]="dense()">
      <thead>
        <tr>
          @for (column of content().columns; track $index) {
            <th [class.stats__centered]="column.kind !== 'text'">
              {{ column.label }}
            </th>
          }
        </tr>
      </thead>
      <tbody>
        @for (row of rows(); track $index) {
          <tr>
            @for (cell of row; track $index) {
              <td [class.stats__centered]="cell.kind !== 'text'">
                @switch (cell.kind) {
                  @case ('outcome') {
                    @if (cell.value === 'scored') {
                      <span class="stats__scored"
                        ><i class="pi pi-check"></i> gol</span
                      >
                    } @else {
                      <span class="stats__missed"
                        ><i class="pi pi-times"></i> pudło</span
                      >
                    }
                  }
                  @case ('goals') {
                    @if (cell.value) {
                      {{ '⚽'.repeat(+cell.value) }}
                    } @else {
                      <span class="stats__empty">–</span>
                    }
                  }
                  @case ('cards') {
                    @for (card of cell.cards; track $index) {
                      <span
                        class="stats__card"
                        [class.stats__card--red]="card === 'R'"
                      ></span>
                    } @empty {
                      <span class="stats__empty">–</span>
                    }
                  }
                  @default {
                    {{ cell.value }}
                  }
                }
              </td>
            }
          </tr>
        }
      </tbody>
    </table>
  `,
  styles: `
    :host {
      display: contents;
    }

    .stats {
      width: 100%;
      border-collapse: separate;
      border-spacing: 0;
      background: var(--quiz-surface);
      border: 2px solid var(--quiz-line);
      border-radius: 18px;
      overflow: hidden;

      th {
        font-size: 26px;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        color: var(--quiz-muted);
        text-align: left;
        padding: 14px 30px;
        border-bottom: 2px solid var(--quiz-line);
        background: var(--quiz-rail);
      }

      td {
        font-size: 38px;
        font-weight: 650;
        padding: 9px 30px;
        border-bottom: 1px solid var(--quiz-line);
        white-space: nowrap;
      }

      tr:last-child td {
        border-bottom: none;
      }

      &--dense td {
        font-size: 32px;
        padding: 6px 26px;
      }
    }

    .stats__centered {
      text-align: center !important;
    }

    .stats__empty {
      color: var(--quiz-muted);
      font-weight: 500;
    }

    .stats__scored {
      color: var(--quiz-good);
      font-weight: 800;
    }

    .stats__missed {
      color: var(--quiz-bad);
      font-weight: 800;
    }

    .stats__card {
      display: inline-block;
      width: 22px;
      height: 32px;
      border-radius: 4px;
      vertical-align: middle;
      margin-right: 6px;
      background: var(--quiz-card-yellow);

      &--red {
        background: var(--quiz-card-red);
      }
    }
  `,
})
export class StatisticsSlide implements QuestionTypeSlide<StatisticsContent> {
  readonly content = input.required<StatisticsContent>();
  readonly prompt = input.required<string>();
  readonly revealed = input(false);

  protected readonly dense = computed(
    () => this.content().rows.length > DENSE_ROWS,
  );

  /** Wiersze z rodzajem komórki z nagłówka kolumny; kartki `YR` rozbite na kolejne kartki. */
  protected readonly rows = computed(() => {
    const { columns, rows } = this.content();
    return rows.map((row) =>
      row.map((value, index) => {
        const kind = columns[index].kind;
        return {
          kind,
          value,
          cards: kind === 'cards' ? [...String(value)] : [],
        };
      }),
    );
  });
}
