import { polishDate, polishPlural } from './polish-text';

describe('polishPlural', () => {
  it.each([
    [1, 'pytanie'],
    [2, 'pytania'],
    [4, 'pytania'],
    [5, 'pytań'],
    [10, 'pytań'],
    [12, 'pytań'],
    [22, 'pytania'],
    [40, 'pytań'],
  ])('%i → %s', (count, expected) => {
    expect(polishPlural(count, 'pytanie', 'pytania', 'pytań')).toBe(expected);
  });
});

describe('polishDate', () => {
  it('formats an ISO date the Polish way', () => {
    expect(polishDate('2010-05-22')).toBe('22.05.2010');
  });

  it('leaves other text untouched', () => {
    expect(polishDate('maj 2010')).toBe('maj 2010');
  });
});
