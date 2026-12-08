import { validateQuestionContent } from './validate-question-content';

function lineup(color: string, formation = '4-4-2') {
  return {
    color,
    formation,
    players: Array.from({ length: 11 }, (_, index) => ({
      name: `Zawodnik ${index + 1}`,
      number: index + 1,
    })),
    hidden: [0, 5],
  };
}

const VALID_CONTENT: Record<string, unknown> = {
  'kim-jestem': { answer: 'Jan Testowy' },
  otwarte: { answer: '7', answerDetail: 'od sezonu 01/02' },
  abc: {
    options: ['10', '20', '30'],
    correctIndex: 1,
    answerDetail: '26 W',
    optionDetails: ['a', 'b', 'c'],
  },
  wymien: { answers: ['Klub A', 'Klub B'], required: 1 },
  'wspolny-klub': {
    players: ['Adam Testowy', 'Bartek Testowy', 'Cezary Testowy'],
    answer: 'Klub Wspólny',
  },
  trofea: {
    trophies: [{ trophy: 'Puchar Testowy', seasons: ['06/07', '07/08'] }],
    answer: 'Jan Testowy',
  },
  wojaze: {
    stints: [
      { club: 'Klub A', from: 2001, to: 2004 },
      { club: 'Klub B', from: 2007, to: 2009, loan: true },
      { club: 'Klub A', from: 2018 },
    ],
    answer: 'Jan Testowy',
  },
  statystyki: {
    columns: [
      { label: 'Data', kind: 'text' },
      { label: 'Min.', kind: 'number' },
      { label: 'Gole', kind: 'goals' },
      { label: 'Kartki', kind: 'cards' },
      { label: 'Karny', kind: 'outcome' },
    ],
    rows: [['14.11.2026', 70, 1, 'YR', 'scored']],
    answer: 'Jan Testowy',
  },
  sklady: {
    match: {
      home: 'Klub A',
      away: 'Klub B',
      score: '0:2',
      competition: 'Puchar Testowy',
      date: '2020-05-01',
      place: 'Testowo',
    },
    home: lineup('#dc052d'),
    away: lineup('#0068a8', '4-2-3-1'),
  },
};

function errorsOf(type: string, content: unknown): string[] {
  const result = validateQuestionContent(type, content);
  return result.valid ? [] : result.errors;
}

describe('validateQuestionContent', () => {
  it.each(Object.entries(VALID_CONTENT))(
    'accepts valid %s',
    (type, content) => {
      const result = validateQuestionContent(type, content);
      expect(result).toEqual({ valid: true, value: { type, content } });
    },
  );

  it('rejects an unknown type', () => {
    expect(errorsOf('siatka', {})).toEqual([
      'type: nieznany typ pytania „siatka”',
    ]);
  });

  it('rejects content that is not an object', () => {
    expect(errorsOf('kim-jestem', 'Jan Testowy')).toEqual([
      'content: oczekiwano obiektu',
    ]);
  });

  it('rejects unknown fields and a missing answer, reporting both', () => {
    expect(errorsOf('otwarte', { odpowiedz: '7' })).toEqual([
      'content.odpowiedz: nieznane pole',
      'content.answer: oczekiwano niepustego tekstu',
    ]);
  });

  it('rejects an ABC correct index outside the options', () => {
    expect(errorsOf('abc', { options: ['A', 'B'], correctIndex: 2 })).toEqual([
      'content.correctIndex: oczekiwano liczby od 0 do 1',
    ]);
  });

  it('requires one option detail per option', () => {
    expect(
      errorsOf('abc', {
        options: ['A', 'B', 'C'],
        correctIndex: 0,
        optionDetails: ['1', '2'],
      }),
    ).toEqual([
      'content.optionDetails: oczekiwano dokładnie 3 pozycji, jest 2',
    ]);
  });

  it('rejects ABC with a single option', () => {
    expect(errorsOf('abc', { options: ['A'], correctIndex: 0 })).toContain(
      'content.options: oczekiwano od 2 do 4 pozycji, jest 1',
    );
  });

  it('rejects Wymień above the limit of 20 answers', () => {
    const answers = Array.from({ length: 21 }, (_, index) => `Klub ${index}`);
    expect(errorsOf('wymien', { answers })).toEqual([
      'content.answers: oczekiwano od 1 do 20 pozycji, jest 21',
    ]);
  });

  it('rejects Wymień requiring more answers than listed', () => {
    expect(errorsOf('wymien', { answers: ['A'], required: 2 })).toEqual([
      'content.required: oczekiwano liczby od 1 do 1',
    ]);
  });

  it('requires exactly three players for Wspólny klub', () => {
    expect(
      errorsOf('wspolny-klub', { players: ['A', 'B'], answer: 'Klub' }),
    ).toEqual(['content.players: oczekiwano dokładnie 3 pozycji, jest 2']);
  });

  it('requires seasons for every trophy', () => {
    expect(
      errorsOf('trofea', {
        trophies: [{ trophy: 'Puchar', seasons: [] }],
        answer: 'X',
      }),
    ).toEqual([
      'content.trophies[0].seasons: oczekiwano co najmniej 1 pozycji, jest 0',
    ]);
  });

  it('rejects Wojaże without stints and a stint ending before it starts', () => {
    expect(errorsOf('wojaze', { stints: [], answer: 'X' })).toEqual([
      'content.stints: oczekiwano co najmniej 1 pozycji, jest 0',
    ]);
    expect(
      errorsOf('wojaze', {
        stints: [{ club: 'Klub A', from: 2010, to: 2005 }],
        answer: 'X',
      }),
    ).toEqual(['content.stints[0].to: oczekiwano liczby od 2010 do 2100']);
  });

  it('rejects statistics rows that do not match the columns', () => {
    const columns = [
      { label: 'Data', kind: 'text' },
      { label: 'Karny', kind: 'outcome' },
    ];
    expect(
      errorsOf('statystyki', {
        columns,
        rows: [['14.09'], ['15.09', 'v']],
        answer: 'X',
      }),
    ).toEqual([
      'content.rows[0]: oczekiwano dokładnie 2 pozycji, jest 1',
      'content.rows[1][1]: oczekiwano jednego z: „scored”, „missed”',
    ]);
  });

  it('rejects statistics without rows and with an unknown column kind', () => {
    expect(
      errorsOf('statystyki', {
        columns: [{ label: 'X', kind: 'date' }],
        rows: [],
        answer: 'X',
      }),
    ).toEqual([
      'content.columns[0].kind: oczekiwano jednego z: text, number, outcome, goals, cards',
      'content.rows: oczekiwano co najmniej 1 pozycji, jest 0',
    ]);
  });

  it('rejects a lineup with a formation not summing to 10', () => {
    const content = {
      ...(VALID_CONTENT['sklady'] as object),
      home: lineup('#dc052d', '4-4-3'),
    };
    expect(errorsOf('sklady', content)).toEqual([
      'content.home.formation: linie formacji muszą sumować się do 10, jest 11',
    ]);
  });

  it('rejects lineups with the same colour, a short squad and a hidden index out of range', () => {
    const away = { ...lineup('#DC052D'), hidden: [11] };
    const home = {
      ...lineup('#dc052d'),
      players: lineup('#dc052d').players.slice(1),
    };
    expect(
      errorsOf('sklady', {
        ...(VALID_CONTENT['sklady'] as object),
        home,
        away,
      }),
    ).toEqual([
      'content.home.players: oczekiwano dokładnie 11 pozycji, jest 10',
      'content.away.hidden[0]: oczekiwano liczby od 0 do 10',
    ]);
    expect(
      errorsOf('sklady', {
        ...(VALID_CONTENT['sklady'] as object),
        away: lineup('#DC052D'),
      }),
    ).toEqual(['content.away.color: drużyny muszą mieć różne kolory']);
  });
});
