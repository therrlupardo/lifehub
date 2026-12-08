/** Odmiana rzeczownika po liczebniku: 1 pytanie, 2 pytania, 5 pytań, 22 pytania. */
export function polishPlural(
  count: number,
  singular: string,
  paucal: string,
  plural: string,
): string {
  if (count === 1) {
    return singular;
  }
  const lastDigit = count % 10;
  const lastTwoDigits = count % 100;
  const isPaucal =
    lastDigit >= 2 &&
    lastDigit <= 4 &&
    (lastTwoDigits < 12 || lastTwoDigits > 14);
  return isPaucal ? paucal : plural;
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Data `RRRR-MM-DD` jako `DD.MM.RRRR`; inny tekst zostaje bez zmian. */
export function polishDate(text: string): string {
  const match = ISO_DATE.exec(text);
  return match ? `${match[3]}.${match[2]}.${match[1]}` : text;
}
