import { translateQuestion, VERIFICATION_MARKER } from './translate-question';

// Pytania fikcyjne — repo jest publiczne, prawdziwa treść quizu nie może tu trafić.

function source(fields: Record<string, unknown>): Record<string, unknown> {
  return {
    id: 'xx-01',
    status: 'approved',
    used_in: [],
    as_of: '2026-01-15',
    valid_until: null,
    difficulty: 2,
    points: 1,
    ...fields,
  };
}

function lineup(prefix: string, color: string) {
  return {
    color,
    formation: '4-4-2',
    players: Array.from({ length: 11 }, (_, index) => ({
      number: index + 1,
      name: `${prefix} ${index + 1}`,
    })),
    hidden: [2, 9],
  };
}

describe('translateQuestion', () => {
  it('maps common fields and the default scoring', () => {
    const { question, errors } = translateQuestion(
      source({
        type: 'kim-jestem',
        question: 'Urodziłem się w Fikcyjnie…',
        answer: 'Jan Kowalski (FC Przykład)',
        notes: 'Notatka prowadzącego',
      }),
    );
    expect(errors).toEqual([]);
    expect(question).toEqual({
      sourceId: 'xx-01',
      type: 'kim-jestem',
      prompt: 'Urodziłem się w Fikcyjnie…',
      scoring: '1 pkt',
      points: 1,
      difficulty: 2,
      asOf: '2026-01-15',
      notes: 'Notatka prowadzącego',
      content: { answer: 'Jan Kowalski', answerDetail: 'FC Przykład' },
      needsVerification: false,
      images: [],
    });
  });

  it('reads question and answer images with their MIME type', () => {
    const { question, errors } = translateQuestion(
      source({
        type: 'kim-jestem',
        question: 'Kto to?',
        answer: 'Jan Kowalski',
        image: 'zdjecia/xx-01.PNG',
        answer_image: 'zdjecia/xx-01-odpowiedz.webp',
      }),
    );
    expect(errors).toEqual([]);
    expect(question?.images).toEqual([
      { role: 'question', path: 'zdjecia/xx-01.PNG', mimeType: 'image/png' },
      {
        role: 'answer',
        path: 'zdjecia/xx-01-odpowiedz.webp',
        mimeType: 'image/webp',
      },
    ]);
  });

  it('rejects an image outside the quiz repo or in an unknown format', () => {
    const outside = translateQuestion(
      source({
        type: 'otwarte',
        question: 'Co to?',
        answer: 'X',
        image: '../sekret.png',
      }),
    );
    expect(outside.errors).toEqual([
      'image: oczekiwano ścieżki względem repo quizu, np. zdjecia/pl-11.webp',
    ]);
    const unknownFormat = translateQuestion(
      source({
        type: 'otwarte',
        question: 'Co to?',
        answer: 'X',
        answer_image: 'zdjecia/a.gif',
      }),
    );
    expect(unknownFormat.errors).toEqual([
      'answer_image: nieobsługiwany format „gif” — dozwolone: png, jpg, jpeg, webp',
    ]);
  });

  it('maps liczba to otwarte and keeps question-level scoring', () => {
    const { question } = translateQuestion(
      source({
        type: 'liczba',
        question: 'Ile?',
        scoring: '1 punkt za liczbę',
        points: 2,
        answer: 7,
      }),
    );
    expect(question?.type).toBe('otwarte');
    expect(question?.scoring).toBe('1 punkt za liczbę');
    expect(question?.content).toEqual({ answer: '7' });
  });

  it('moves trailing parentheses of ABC options to details shown on the answer', () => {
    const { question, errors } = translateQuestion(
      source({
        type: 'abc',
        question: 'Kto zagrał najwięcej?',
        options: ['Adam Testowy (57)', 'Bartek Testowy (72)', 'Cezary (70)'],
        answer: 'Bartek Testowy',
      }),
    );
    expect(errors).toEqual([]);
    expect(question?.content).toEqual({
      options: ['Adam Testowy', 'Bartek Testowy', 'Cezary'],
      correctIndex: 1,
      optionDetails: ['57', '72', '70'],
    });
    const mixed = translateQuestion(
      source({
        type: 'abc',
        question: 'Kto?',
        options: ['A (1)', 'B'],
        answer: 'A',
      }),
    );
    expect(mixed.errors).toEqual([
      'options: dopisek w nawiasie musi mieć każda opcja albo żadna',
    ]);
  });

  it('prepends the verification marker to notes', () => {
    const withNotes = translateQuestion(
      source({
        type: 'otwarte',
        question: 'Kto?',
        answer: 'Nowak',
        notes: 'Sprawdź po sezonie',
        verify: true,
      }),
    );
    expect(withNotes.question?.notes).toBe(
      `${VERIFICATION_MARKER}\n\nSprawdź po sezonie`,
    );
    expect(withNotes.question?.needsVerification).toBe(true);

    const withoutNotes = translateQuestion(
      source({
        type: 'otwarte',
        question: 'Kto?',
        answer: 'Nowak',
        verify: true,
      }),
    );
    expect(withoutNotes.question?.notes).toBe(VERIFICATION_MARKER);
  });

  it('rejects questions that are not approved', () => {
    const { question, errors } = translateQuestion(
      source({
        type: 'otwarte',
        status: 'proposal',
        question: 'Kto?',
        answer: 'Nowak',
      }),
    );
    expect(question).toBeUndefined();
    expect(errors).toEqual([
      'status: „proposal” — importujemy tylko pytania approved',
    ]);
  });

  it('builds abc content', () => {
    const { question } = translateQuestion(
      source({
        type: 'abc',
        question: 'Ile punktów?',
        options: ['87', '90', '93'],
        answer: '90 (rekord fikcyjnej ligi)',
      }),
    );
    expect(question?.content).toEqual({
      options: ['87', '90', '93'],
      correctIndex: 1,
      answerDetail: 'rekord fikcyjnej ligi',
    });
  });

  it('builds wymien content without the leading count', () => {
    const { question } = translateQuestion(
      source({
        type: 'wymien',
        question: 'Ile klubów? Wymień je',
        answer: ['2', 'FC Alfa', 'FC Beta'],
        required: 1,
      }),
    );
    expect(question?.content).toEqual({
      answers: ['FC Alfa', 'FC Beta'],
      required: 1,
    });
  });

  it('builds wspolny-klub content from the question text', () => {
    const { question } = translateQuestion(
      source({
        type: 'wspolny-klub',
        question: 'W jakim klubie grali: Kowalski, Nowak i Wiśniewski?',
        answer: 'FC Przykład',
      }),
    );
    expect(question?.content).toEqual({
      players: ['Kowalski', 'Nowak', 'Wiśniewski'],
      answer: 'FC Przykład',
    });
  });

  it('builds trofea content and warns about a dropped detail', () => {
    const { question, warnings } = translateQuestion(
      source({
        type: 'trofea',
        question: 'Czyja to lista trofeów?',
        list: ['Mistrz Fikcji 01/02, 02/03', 'Puchar Wymyślony 2005'],
        answer: 'Jan Kowalski (bramkarz)',
      }),
    );
    expect(question?.content).toEqual({
      trophies: [
        { trophy: 'Mistrz Fikcji', seasons: ['01/02', '02/03'] },
        { trophy: 'Puchar Wymyślony', seasons: ['2005'] },
      ],
      answer: 'Jan Kowalski',
    });
    expect(warnings).toHaveLength(1);
  });

  it('builds wojaze content with the fixed prompt', () => {
    const { question } = translateQuestion(
      source({
        type: 'wojaze',
        answer: 'Jan Kowalski',
        stints: [
          { club: 'FC Alfa (młodzież)', from: 2001, to: 2004 },
          { club: 'FC Beta', from: 2004, loan: true },
        ],
      }),
    );
    expect(question?.prompt).toBe('Czyje to wojaże?');
    expect(question?.content).toEqual({
      answer: 'Jan Kowalski',
      stints: [
        { club: 'FC Alfa (młodzież)', from: 2001, to: 2004 },
        { club: 'FC Beta', from: 2004, loan: true },
      ],
    });
  });

  it('reports contract errors, e.g. a stint without a year', () => {
    const { question, errors } = translateQuestion(
      source({
        type: 'wojaze',
        answer: 'Jan Kowalski',
        stints: [{ club: 'FC Alfa', to: 2004 }],
      }),
    );
    expect(question).toBeUndefined();
    expect(errors).toEqual([
      'content.stints[0].from: oczekiwano liczby całkowitej',
    ]);
  });

  it('builds statystyki content', () => {
    const { question } = translateQuestion(
      source({
        type: 'statystyki',
        question: 'Czyja to statystyka?',
        answer: 'Jan Kowalski (1 z 2)',
        columns: [
          { label: 'Rywal', kind: 'text' },
          { label: 'Karny', kind: 'outcome' },
        ],
        rows: [
          ['FC Alfa', 'scored'],
          ['FC Beta', 'missed'],
        ],
      }),
    );
    expect(question?.content).toEqual({
      answer: 'Jan Kowalski',
      answerDetail: '1 z 2',
      columns: [
        { label: 'Rywal', kind: 'text' },
        { label: 'Karny', kind: 'outcome' },
      ],
      rows: [
        ['FC Alfa', 'scored'],
        ['FC Beta', 'missed'],
      ],
    });
  });

  describe('sklady', () => {
    const match = {
      home: 'FC Alfa',
      away: 'FC Beta',
      score: '1:0',
      competition: 'Sparing',
      date: '2001-01-01',
      place: 'Stadion Fikcyjny',
    };

    it('accepts an answer list matching the hidden players', () => {
      const { question, errors } = translateQuestion(
        source({
          type: 'sklady',
          question: 'Uzupełnij składy',
          answer: ['Alfa 3', 'Alfa 10', 'Beta 3', 'Beta 10'],
          match,
          home: lineup('Alfa', '#ff0000'),
          away: lineup('Beta', '#0000ff'),
        }),
      );
      expect(errors).toEqual([]);
      expect(question?.content).toEqual({
        match,
        home: lineup('Alfa', '#ff0000'),
        away: lineup('Beta', '#0000ff'),
      });
    });

    it('rejects an answer list that differs from the hidden players', () => {
      const { errors } = translateQuestion(
        source({
          type: 'sklady',
          question: 'Uzupełnij składy',
          answer: ['Alfa 3', 'Alfa 10', 'Beta 3', 'Ktoś Inny'],
          match,
          home: lineup('Alfa', '#ff0000'),
          away: lineup('Beta', '#0000ff'),
        }),
      );
      expect(errors).toEqual([
        'answer: lista odpowiedzi nie zgadza się z zakrytymi zawodnikami (hidden) — tylko w answer: [Ktoś Inny], tylko w hidden: [Beta 10]',
      ]);
    });
  });

  it('lists fields it does not carry over', () => {
    const { ignoredFields } = translateQuestion(
      source({
        type: 'otwarte',
        question: 'Kto?',
        answer: 'Nowak',
        media: 'zdjecie.jpg',
        options: ['A', 'B'],
      }),
    );
    expect(ignoredFields).toEqual(['media', 'options']);
  });

  it('collects several errors at once', () => {
    const { errors } = translateQuestion(
      source({
        type: 'abc',
        question: '',
        points: 0,
        as_of: '15.01.2026',
        options: ['A', 'B'],
        answer: 'C',
      }),
    );
    expect(errors).toEqual([
      'question: oczekiwano niepustego tekstu',
      'points: oczekiwano liczby całkowitej ≥ 1',
      'as_of: oczekiwano daty RRRR-MM-DD',
      'odpowiedź „C” nie zaczyna się od żadnej z opcji',
    ]);
  });

  it('rejects an unknown type', () => {
    expect(translateQuestion(source({ type: 'zgadywanka' })).errors).toEqual([
      'type: nieznany typ pytania „zgadywanka”',
    ]);
  });
});
