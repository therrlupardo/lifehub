import { BankFile, buildImport } from './build-import';

// Bank i edycja fikcyjne — repo jest publiczne.

function openQuestion(id: string, fields: Record<string, unknown> = {}) {
  return {
    id,
    status: 'approved',
    type: 'otwarte',
    question: `Pytanie ${id}?`,
    points: 1,
    answer: `Odpowiedź ${id}`,
    ...fields,
  };
}

const BANK: BankFile[] = [
  {
    fileName: 'alfa.yaml',
    document: {
      category: 'alfa',
      scoring: 'ignorowana punktacja kategorii',
      questions: [
        openQuestion('al-01'),
        openQuestion('al-02', { verify: true }),
        openQuestion('al-03', { status: 'proposal' }),
      ],
    },
  },
  {
    fileName: 'beta.yaml',
    document: {
      questions: [openQuestion('be-01', { media: 'plik.png' })],
    },
  },
];

const EDITION = {
  id: '2099',
  title: 'Quiz fikcyjny',
  slug: 'quiz-fikcyjny-2099',
  date: '2099-12-13',
  eyebrow: 'Klub Testowy',
  status: 'draft',
  rules: ['Gramy'],
  rounds: [
    { name: 'Grupa 1', questions: ['al-01', 'be-01'] },
    { name: 'Grupa 2', questions: ['al-02'] },
  ],
};

function sequentialIds() {
  let counter = 0;
  return () => `id-${++counter}`;
}

describe('buildImport', () => {
  it('builds the quiz, its questions and placements', () => {
    const result = buildImport(BANK, EDITION, sequentialIds());
    if (!result.ok) {
      throw new Error(JSON.stringify(result.errors));
    }
    const { plan, ignoredFields } = result;
    expect(plan.quiz).toEqual({
      id: 'id-4',
      slug: 'quiz-fikcyjny-2099',
      title: 'Quiz fikcyjny',
      date: '2099-12-13',
      eyebrow: 'Klub Testowy',
    });
    expect(plan.questions.map((question) => question.sourceId)).toEqual([
      'al-01',
      'be-01',
      'al-02',
    ]);
    expect(plan.placements).toEqual([
      {
        questionId: 'id-1',
        sectionNumber: 1,
        sectionName: 'Grupa 1',
        position: 1,
      },
      {
        questionId: 'id-2',
        sectionNumber: 1,
        sectionName: 'Grupa 1',
        position: 2,
      },
      {
        questionId: 'id-3',
        sectionNumber: 2,
        sectionName: 'Grupa 2',
        position: 1,
      },
    ]);
    expect(ignoredFields).toEqual([
      { subject: 'edycja', message: 'id, status, rules' },
      { subject: 'be-01', message: 'media' },
    ]);
  });

  it('imports only questions used in the edition', () => {
    const result = buildImport(BANK, EDITION, sequentialIds());
    expect(result.ok && result.plan.questions).toHaveLength(3);
  });

  it('fails with every error and no plan', () => {
    const result = buildImport(
      [
        ...BANK,
        {
          fileName: 'gamma.yaml',
          document: { questions: [openQuestion('al-01')] },
        },
      ],
      {
        ...EDITION,
        rounds: [
          { name: 'Grupa 1', questions: ['al-01', 'al-03', 'xx-99'] },
          { name: 'Grupa 2', questions: ['be-01', 'be-01'] },
        ],
      },
      sequentialIds(),
    );
    expect(result).toEqual({
      ok: false,
      errors: [
        { subject: 'al-01', message: 'pytanie występuje w banku 2 razy' },
        {
          subject: 'al-03',
          message: 'status: „proposal” — importujemy tylko pytania approved',
        },
        { subject: 'xx-99', message: 'brak pytania w banku' },
        {
          subject: 'be-01',
          message: 'pytanie występuje w edycji więcej niż raz',
        },
      ],
    });
  });

  it('validates edition metadata', () => {
    const result = buildImport(
      BANK,
      { title: '', slug: 'Zły Slug', date: '13.12.2099', rounds: [], extra: 1 },
      sequentialIds(),
    );
    expect(
      result.ok ? [] : result.errors.map((error) => error.message),
    ).toEqual([
      'nieznane pola: extra',
      'slug: oczekiwano tekstu z małych liter, cyfr i myślników',
      'title: oczekiwano niepustego tekstu',
      'date: oczekiwano daty RRRR-MM-DD',
      'rounds: oczekiwano niepustej listy sekcji',
    ]);
  });
});
