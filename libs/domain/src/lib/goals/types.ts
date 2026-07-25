/** Kształt celu — dwa i tylko dwa (ticket 001). */
export type GoalShape = 'CUMULATIVE' | 'THRESHOLD';

/** Kierunek porównania z targetem. */
export type Comparator = 'GTE' | 'LTE';

/**
 * Znormalizowana krotka emitowana przez strategię źródła.
 * `eventDate` to DATA ZDARZENIA (ISO 'YYYY-MM-DD'), nie data wpisu —
 * to ona decyduje, do którego roku wkład należy.
 */
export interface Contribution {
  eventDate: string;
  value: number;
  ref: string;
}

/** Wejście silnika — target jest już rozwiązany do liczby. */
export interface GoalStateInput {
  shape: GoalShape;
  comparator: Comparator;
  target: number;
  contributions: Contribution[];
  year: number;
  asOf: string; // ISO 'YYYY-MM-DD' — "dziś" dla tempa i zamrożenia
}

/** Tempo (tylko CUMULATIVE): stan na dziś vs liniowo oczekiwany. */
export interface Pace {
  asOf: string;
  currentToDate: number;
  expected: number;
  delta: number;
}

/** Wynik liczenia celu. */
export interface GoalState {
  target: number;
  /** CUMULATIVE: suma roczna. THRESHOLD: najlepszy wkład albo `null` (brak danych). */
  current: number | null;
  achieved: boolean;
  /** `null` dla THRESHOLD (tempo nie ma sensu). */
  pace: Pace | null;
}
