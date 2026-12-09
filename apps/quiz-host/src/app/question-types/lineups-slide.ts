import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { Lineup, LineupsContent } from '@lifehub/quiz-contract';
import { polishDate } from '../quiz/polish-text';
import { QuestionTypeSlide } from './question-type-slide';

// Pozycje na połowie w procentach szerokości boiska: bramkarz przy linii, ostatnia linia przed środkiem.
const GOAL_LINE_DEPTH = 5;
const LAST_LINE_DEPTH = 45;

type NumberTone = 'dark' | 'light';

interface PlacedPlayer {
  name: string;
  number: number;
  color: string;
  /** Kolor numeru o większym kontraście WCAG z koszulką. */
  numberTone: NumberTone;
  /** Koszulka w kolorze znacznika „?” — zakryci dostają znacznik zastępczy. */
  markerLikeShirt: boolean;
  hidden: boolean;
  left: number;
  top: number;
}

/**
 * Uzupełnij składy (#135): obie drużyny, każda na swojej połowie, kropki w kolorze drużyny z numerem
 * i nazwiskiem; zakryci to żółte „?” (fioletowe, gdy drużyna gra na żółto), a na odpowiedzi ich
 * nazwiska podświetlone tym samym kolorem.
 */
@Component({
  selector: 'quiz-lineups-slide',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="match">
      <div class="match__team">
        <span
          class="match__swatch"
          [style.background]="content().home.color"
        ></span>
        {{ content().match.home }}
      </div>
      <div class="match__score">{{ content().match.score }}</div>
      <div class="match__team match__team--away">
        {{ content().match.away }}
        <span
          class="match__swatch"
          [style.background]="content().away.color"
        ></span>
      </div>
    </header>
    <p class="match__meta">{{ meta() }}</p>
    <div class="pitch">
      <div class="pitch__box pitch__box--left"></div>
      <div class="pitch__box pitch__box--right"></div>
      @for (player of players(); track $index) {
        <div
          class="player"
          [class.player--hidden]="player.hidden && !revealed()"
          [class.player--revealed]="player.hidden && revealed()"
          [class.player--alternate-marker]="player.markerLikeShirt"
          [style.left.%]="player.left"
          [style.top.%]="player.top"
        >
          <span
            class="player__dot"
            [style.background]="player.color"
            [class.player__dot--dark-number]="player.numberTone === 'dark'"
            [class.player__dot--light-number]="player.numberTone === 'light'"
          >
            {{ player.hidden && !revealed() ? '?' : player.number }}
          </span>
          @if (!player.hidden || revealed()) {
            <span class="player__name">{{ player.name }}</span>
          }
        </div>
      }
    </div>
  `,
  styleUrl: './lineups-slide.scss',
})
export class LineupsSlide implements QuestionTypeSlide<LineupsContent> {
  readonly content = input.required<LineupsContent>();
  readonly prompt = input.required<string>();
  readonly revealed = input(false);

  protected readonly meta = computed(() => {
    const { competition, date, place } = this.content().match;
    return `${competition} · ${polishDate(date)} · ${place}`;
  });

  protected readonly players = computed(() => [
    ...placeLineup(this.content().home, 'left'),
    ...placeLineup(this.content().away, 'right'),
  ]);
}

/**
 * Rozstawia 11 zawodników: bramkarz, potem linie formacji od obrony do ataku; w linii od prawej do
 * lewej z perspektywy drużyny (gospodarz atakuje w prawo, więc jego prawa strona jest na dole).
 */
function placeLineup(lineup: Lineup, half: 'left' | 'right'): PlacedPlayer[] {
  const lines = [1, ...lineup.formation.split('-').map(Number)];
  const lineSpacing = (LAST_LINE_DEPTH - GOAL_LINE_DEPTH) / (lines.length - 1);
  const numberTone = numberToneFor(lineup.color);
  const markerLikeShirt = isMarkerLikeShirt(lineup.color);
  const placed: PlacedPlayer[] = [];
  let playerIndex = 0;
  lines.forEach((size, lineIndex) => {
    const depth = GOAL_LINE_DEPTH + lineIndex * lineSpacing;
    for (let slot = 0; slot < size; slot++) {
      const fromTop = half === 'right' ? slot : size - 1 - slot;
      const player = lineup.players[playerIndex];
      placed.push({
        ...player,
        color: lineup.color,
        numberTone,
        markerLikeShirt,
        hidden: lineup.hidden.includes(playerIndex),
        left: half === 'right' ? 100 - depth : depth,
        top: ((fromTop + 1) / (size + 1)) * 100,
      });
      playerIndex++;
    }
  });
  return placed;
}

// region kolory koszulek
// Względna luminancja (WCAG) tokenów, którymi piszemy numer: --quiz-surface i --quiz-ink.
const LIGHT_NUMBER_LUMINANCE = 1;
const DARK_NUMBER_LUMINANCE = 0.0125;

// Odcienie (HSL, stopnie) żółci i złota — zlewają się z żółtym znacznikiem --quiz-accent.
const MARKER_HUE_FROM = 35;
const MARKER_HUE_TO = 70;
const MARKER_MIN_SATURATION = 0.5;
const MARKER_MIN_LIGHTNESS = 0.35;

/** Kolor numeru, który ma z koszulką `#rrggbb` (kontrakt) większy kontrast WCAG. */
function numberToneFor(teamColor: string): NumberTone {
  const shirtLuminance = relativeLuminance(teamColor);
  const lightContrast = contrastRatio(LIGHT_NUMBER_LUMINANCE, shirtLuminance);
  const darkContrast = contrastRatio(shirtLuminance, DARK_NUMBER_LUMINANCE);
  return darkContrast > lightContrast ? 'dark' : 'light';
}

/** Czy koszulka jest żółta/złota, czyli w kolorze znacznika zakrytego zawodnika. */
function isMarkerLikeShirt(teamColor: string): boolean {
  const [red, green, blue] = rgbChannels(teamColor);
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const lightness = (max + min) / 2;
  if (max === min || lightness < MARKER_MIN_LIGHTNESS) {
    return false;
  }
  const saturation = (max - min) / (1 - Math.abs(2 * lightness - 1));
  // Żółć ma maksimum w czerwonym kanale (odcień 0–60°) albo w zielonym (60–120°).
  const hue =
    max === red
      ? 60 * ((green - blue) / (max - min))
      : 60 * ((blue - red) / (max - min) + 2);
  return (
    saturation >= MARKER_MIN_SATURATION &&
    hue >= MARKER_HUE_FROM &&
    hue <= MARKER_HUE_TO
  );
}

function rgbChannels(color: string): [number, number, number] {
  const [red, green, blue] = [1, 3, 5].map(
    (offset) => parseInt(color.slice(offset, offset + 2), 16) / 255,
  );
  return [red, green, blue];
}

function relativeLuminance(color: string): number {
  const [red, green, blue] = rgbChannels(color).map((channel) =>
    channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrastRatio(lighter: number, darker: number): number {
  return (lighter + 0.05) / (darker + 0.05);
}
// endregion
