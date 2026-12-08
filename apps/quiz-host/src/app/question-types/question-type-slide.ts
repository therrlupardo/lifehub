import { InputSignal } from '@angular/core';

/** Wejścia komponentu slajdu typu: ten sam materiał na slajdzie pytania i (z odsłonięciem) odpowiedzi. */
export interface QuestionTypeSlide<Content> {
  readonly content: InputSignal<Content>;
  /** Polecenie pytania. */
  readonly prompt: InputSignal<string>;
  /** Slajd odpowiedzi — typ sam decyduje, co odsłania. */
  readonly revealed: InputSignal<boolean>;
}
