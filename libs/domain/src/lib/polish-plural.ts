/** Polish plural categories of a count (`one`, `few`, `many`, …). */
const POLISH_PLURAL = new Intl.PluralRules('pl-PL');

/** Polish noun forms for 1, for 2–4 (and 22–24…), and for the rest. */
export interface PolishNounForms {
  one: string;
  few: string;
  many: string;
}

/** `count` followed by its correctly declined Polish noun, e.g. "2 serie". */
export function countWithNoun(count: number, forms: PolishNounForms): string {
  switch (POLISH_PLURAL.select(count)) {
    case 'one':
      return `${count} ${forms.one}`;
    case 'few':
      return `${count} ${forms.few}`;
    default:
      return `${count} ${forms.many}`;
  }
}
