import { matchesSearch } from './text-search';

describe('matchesSearch', () => {
  it('matches without diacritics or case', () => {
    expect(matchesSearch('Wieczorne rozciąganie', 'ROZCIAGANIE')).toBe(true);
    expect(matchesSearch('Wieczorne rozciąganie', 'ciąg')).toBe(true);
    expect(matchesSearch('Rozciąganie ŁYDEK', 'lydek')).toBe(true);
    expect(matchesSearch('Żółć', 'zolc')).toBe(true);
  });

  it('collapses whitespace in both text and query', () => {
    expect(matchesSearch('Kot   krowa', '  kot krowa ')).toBe(true);
  });

  it('matches everything on a blank query', () => {
    expect(matchesSearch('Plank', '   ')).toBe(true);
  });

  it('rejects text that does not contain the query', () => {
    expect(matchesSearch('Plank', 'pompki')).toBe(false);
  });
});
