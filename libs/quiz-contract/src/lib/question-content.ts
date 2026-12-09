// Kontrakt typu pytania (#131): `content` to unia rozróżniana po `type`. Nowy typ = wpis tutaj
// + walidator w validate-question-content.ts + komponent slajdu w quiz-host (mapa pilnowana przez
// kompilator).

export const QUESTION_TYPES = [
  'kim-jestem',
  'otwarte',
  'abc',
  'wymien',
  'wspolny-klub',
  'trofea',
  'wojaze',
  'statystyki',
  'sklady',
] as const;

export type QuestionType = (typeof QUESTION_TYPES)[number];

// region typy z odpowiedzią-osobą albo odpowiedzią tekstową

/** Wspólny nagłówek odpowiedzi: duża odpowiedź i opcjonalne doprecyzowanie pod nią. */
export interface AnswerHeadline {
  answer: string;
  answerDetail?: string;
}

/** Kim jestem — podpowiedzi to polecenie pytania. */
export type WhoAmIContent = AnswerHeadline;

/** Pytanie otwarte — liczba, nazwisko, klub albo kilka części w jednej linii. */
export type OpenQuestionContent = AnswerHeadline;

export interface MultipleChoiceContent {
  /** 2–4 opcje, wyświetlane jako A, B, C, D. */
  options: string[];
  correctIndex: number;
  answerDetail?: string;
  /** Dopisek do każdej opcji (np. liczba meczów), pokazywany dopiero na odpowiedzi. */
  optionDetails?: string[];
}

export const LIST_ANSWERS_LIMIT = 20;

export interface ListAnswersContent {
  /** Ile trzeba wymienić, gdy mniej niż wszystkie odpowiedzi. */
  required?: number;
  answers: string[];
}

export interface CommonClubContent {
  /** Dokładnie trzech piłkarzy. */
  players: string[];
  /** Klub. */
  answer: string;
}

export interface TrophyEntry {
  trophy: string;
  seasons: string[];
}

export interface TrophiesContent {
  /** Kolejność autora, bez grupowania. */
  trophies: TrophyEntry[];
  answer: string;
}

// endregion

// region wojaże

/** Etap kariery: klub z latami pobytu; `to` pominięte = do dziś. */
export interface CareerStint {
  club: string;
  from: number;
  to?: number;
  loan?: boolean;
}

export interface CareerContent {
  stints: CareerStint[];
  answer: string;
}

// endregion

// region statystyki

export const STATISTICS_COLUMN_KINDS = [
  'text',
  'number',
  'outcome',
  'goals',
  'cards',
] as const;

export type StatisticsColumnKind = (typeof STATISTICS_COLUMN_KINDS)[number];

export const PENALTY_OUTCOMES = ['scored', 'missed'] as const;

export const CARD_SEQUENCES = ['', 'Y', 'YY', 'R', 'YR'] as const;

export interface StatisticsColumn {
  label: string;
  kind: StatisticsColumnKind;
}

export type StatisticsCell = string | number;

export interface StatisticsContent extends AnswerHeadline {
  columns: StatisticsColumn[];
  rows: StatisticsCell[][];
}

// endregion

// region składy

export interface LineupPlayer {
  name: string;
  number: number;
}

export interface Lineup {
  color: string;
  /** Linie od obrony do ataku, np. `4-2-3-1`; suma 10 (bramkarz poza formacją). */
  formation: string;
  /** 11 zawodników: bramkarz, potem linie od obrony do ataku, w linii od prawej do lewej z perspektywy drużyny. */
  players: LineupPlayer[];
  /** Indeksy zakrytych zawodników w `players`. */
  hidden: number[];
}

export interface MatchHeader {
  home: string;
  away: string;
  score: string;
  competition: string;
  date: string;
  place: string;
}

export interface LineupsContent {
  match: MatchHeader;
  home: Lineup;
  away: Lineup;
}

// endregion

export interface QuestionContentByType {
  'kim-jestem': WhoAmIContent;
  otwarte: OpenQuestionContent;
  abc: MultipleChoiceContent;
  wymien: ListAnswersContent;
  'wspolny-klub': CommonClubContent;
  trofea: TrophiesContent;
  wojaze: CareerContent;
  statystyki: StatisticsContent;
  sklady: LineupsContent;
}

/** Typ razem z danymi typu — unia rozróżniana po `type`. */
export type TypedContent = {
  [Type in QuestionType]: { type: Type; content: QuestionContentByType[Type] };
}[QuestionType];
