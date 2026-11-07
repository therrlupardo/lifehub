/**
 * Folds text for a forgiving search: lower case, diacritics stripped (so
 * "rozciaganie" finds "Rozciąganie"), whitespace collapsed. `ł` has no
 * combining-mark decomposition, so it is mapped by hand.
 */
function foldForSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/ł/g, 'l')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Whether `text` contains `query`, case- and diacritics-insensitively. An
 * empty (or blank) query matches everything. Shared by the API's
 * `?search=` filter and the web app's list filters, so both agree.
 */
export function matchesSearch(text: string, query: string): boolean {
  const foldedQuery = foldForSearch(query);
  return foldedQuery === '' || foldForSearch(text).includes(foldedQuery);
}
