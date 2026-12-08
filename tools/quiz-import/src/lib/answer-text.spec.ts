import {
  dropLeadingCount,
  findCorrectOption,
  parseCommonClubPlayers,
  parseTrophyEntry,
  splitTrailingParenthesis,
  TranslationError,
} from './answer-text';

describe('splitTrailingParenthesis', () => {
  it('moves a trailing parenthesis to answerDetail', () => {
    expect(
      splitTrailingParenthesis('Jan Kowalski (101 goli, FC Przykład)'),
    ).toEqual({
      answer: 'Jan Kowalski',
      answerDetail: '101 goli, FC Przykład',
    });
  });

  it('keeps an answer without parenthesis whole', () => {
    expect(splitTrailingParenthesis('  Jan Kowalski ')).toEqual({
      answer: 'Jan Kowalski',
    });
  });

  it('matches nested parentheses from the end', () => {
    expect(splitTrailingParenthesis('12 (8:4 (po dogrywce))')).toEqual({
      answer: '12',
      answerDetail: '8:4 (po dogrywce)',
    });
  });

  it('keeps an answer that is only a parenthesis', () => {
    expect(splitTrailingParenthesis('(brak)')).toEqual({ answer: '(brak)' });
  });

  it('ignores a parenthesis in the middle', () => {
    expect(splitTrailingParenthesis('Kowalski (bramkarz) i Nowak')).toEqual({
      answer: 'Kowalski (bramkarz) i Nowak',
    });
  });
});

describe('findCorrectOption', () => {
  it('finds the option that is an exact answer', () => {
    expect(findCorrectOption(['44', '51', '58'], '51')).toEqual({
      correctIndex: 1,
    });
  });

  it('puts the parenthesised remainder into answerDetail', () => {
    expect(
      findCorrectOption(['87', '90', '93'], '90 (26 zwycięstw, 12 remisów)'),
    ).toEqual({ correctIndex: 1, answerDetail: '26 zwycięstw, 12 remisów' });
  });

  it('strips a dash separator from the remainder', () => {
    expect(
      findCorrectOption(
        ['Jan Kowalski', 'Adam Nowak'],
        'Adam Nowak – 10 (Kowalski 9)',
      ),
    ).toEqual({ correctIndex: 1, answerDetail: '10 (Kowalski 9)' });
  });

  it('respects word boundaries', () => {
    expect(findCorrectOption(['9', '90'], '90 punktów')).toEqual({
      correctIndex: 1,
      answerDetail: 'punktów',
    });
  });

  it('prefers the longest of nested options', () => {
    expect(
      findCorrectOption(['Sparta', 'Sparta Praga'], 'Sparta Praga'),
    ).toEqual({
      correctIndex: 1,
    });
  });

  it('fails when no option starts the answer', () => {
    expect(() => findCorrectOption(['A', 'B'], 'C')).toThrow(TranslationError);
  });

  it('fails when two equal options match', () => {
    expect(() => findCorrectOption(['Nowak', 'Nowak'], 'Nowak')).toThrow(
      TranslationError,
    );
  });
});

describe('dropLeadingCount', () => {
  it('drops a leading purely numeric item', () => {
    expect(dropLeadingCount(['3', 'FC Alfa', 'FC Beta', 'FC Gamma'])).toEqual([
      'FC Alfa',
      'FC Beta',
      'FC Gamma',
    ]);
  });

  it('keeps lists without a count', () => {
    expect(dropLeadingCount(['FC Alfa (30)', '7'])).toEqual([
      'FC Alfa (30)',
      '7',
    ]);
  });
});

describe('parseCommonClubPlayers', () => {
  it('reads three players after the colon', () => {
    expect(
      parseCommonClubPlayers(
        "W jakim klubie grali (niekoniecznie w tym samym czasie): Jan Kowalski, N'Golo Przykładowy i Adam Nowak?",
      ),
    ).toEqual(['Jan Kowalski', "N'Golo Przykładowy", 'Adam Nowak']);
  });

  it('fails for a different number of players', () => {
    expect(() =>
      parseCommonClubPlayers('W jakim klubie grali: Kowalski i Nowak?'),
    ).toThrow('dokładnie 3');
  });

  it('fails without a colon', () => {
    expect(() => parseCommonClubPlayers('Gdzie grali A, B i C?')).toThrow(
      TranslationError,
    );
  });
});

describe('parseTrophyEntry', () => {
  it('splits trophy name and seasons', () => {
    expect(parseTrophyEntry('Mistrz Fikcji 06/07, 07/08')).toEqual({
      trophy: 'Mistrz Fikcji',
      seasons: ['06/07', '07/08'],
    });
  });

  it('accepts four-digit years', () => {
    expect(parseTrophyEntry('Puchar Wymyślony 2019')).toEqual({
      trophy: 'Puchar Wymyślony',
      seasons: ['2019'],
    });
  });

  it('fails without a season', () => {
    expect(() => parseTrophyEntry('Puchar Wymyślony')).toThrow(
      TranslationError,
    );
  });

  it('fails on a malformed later season', () => {
    expect(() => parseTrophyEntry('Puchar Wymyślony 2019, wiosna')).toThrow(
      '„wiosna” nie jest sezonem',
    );
  });
});
