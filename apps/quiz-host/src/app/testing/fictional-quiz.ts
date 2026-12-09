import { Lineup, QuestionDto, QuizDto } from '@lifehub/quiz-contract';

// Fikcyjny quiz do testów — repo jest publiczne, prawdziwe pytania tu nie trafiają (#138).

function lineup(color: string, formation: string, hidden: number[]): Lineup {
  return {
    color,
    formation,
    players: Array.from({ length: 11 }, (_, index) => ({
      name: `Gracz ${color.slice(1, 3)}${index}`,
      number: index + 1,
    })),
    hidden,
  };
}

const HEADER = { scoring: '1 pkt', points: 1 };

export const FICTIONAL_QUESTIONS: QuestionDto[] = [
  {
    ...HEADER,
    id: 'q-who',
    type: 'kim-jestem',
    prompt: 'Grałem w Klubie A i w Klubie B. Kim jestem?',
    content: { answer: 'Jan Testowy', answerDetail: 'Klub A 01/02' },
    image: '/api/questions/q-who/images/question',
    answerImage: '/api/questions/q-who/images/answer',
  },
  {
    ...HEADER,
    id: 'q-open',
    type: 'otwarte',
    prompt: 'Ile goli strzelił Jan Testowy?',
    content: { answer: '42' },
    image: '/api/questions/q-open/images/question',
  },
  {
    ...HEADER,
    id: 'q-abc',
    type: 'abc',
    prompt: 'Który klub wygrał Puchar Testowy?',
    content: {
      options: ['Klub A', 'Klub B', 'Klub C'],
      correctIndex: 1,
      optionDetails: ['3', '7', '5'],
    },
  },
  {
    ...HEADER,
    id: 'q-list',
    type: 'wymien',
    prompt: 'Wymień kluby z Ligi Testowej',
    content: { answers: ['Klub A', 'Klub B'] },
  },
  {
    ...HEADER,
    id: 'q-club',
    type: 'wspolny-klub',
    prompt: 'W jakim klubie grali: Adam, Bartek i Cezary?',
    content: { players: ['Adam', 'Bartek', 'Cezary'], answer: 'Klub Wspólny' },
  },
  {
    ...HEADER,
    id: 'q-trophies',
    type: 'trofea',
    prompt: 'Czyja to lista trofeów?',
    content: {
      trophies: [{ trophy: 'Puchar Testowy', seasons: ['01/02', '02/03'] }],
      answer: 'Jan Testowy',
    },
  },
  {
    ...HEADER,
    id: 'q-career',
    type: 'wojaze',
    prompt: 'Czyje to wojaże?',
    content: {
      stints: [
        { club: 'Klub A', from: 2001, to: 2004 },
        { club: 'Klub B', from: 2004, to: 2005, loan: true },
        { club: 'Klub C', from: 2005 },
      ],
      answer: 'Jan Testowy',
    },
  },
  {
    ...HEADER,
    id: 'q-stats',
    type: 'statystyki',
    prompt: 'Czyja to statystyka karnych?',
    content: {
      columns: [
        { label: 'Data', kind: 'text' },
        { label: 'Karny', kind: 'outcome' },
        { label: 'Kartki', kind: 'cards' },
      ],
      rows: [
        ['01.01.2020', 'scored', 'YR'],
        ['02.02.2021', 'missed', ''],
      ],
      answer: 'Jan Testowy',
    },
  },
  {
    ...HEADER,
    id: 'q-lineups',
    type: 'sklady',
    prompt: 'Uzupełnij składy',
    content: {
      match: {
        home: 'Klub A',
        away: 'Klub B',
        score: '2:1',
        competition: 'Puchar Testowy',
        date: '2020-05-01',
        place: 'Testowo',
      },
      home: lineup('#aa0000', '4-4-2', [0, 10]),
      away: lineup('#ffd500', '4-2-3-1', [3]),
    },
  },
  {
    ...HEADER,
    id: 'q-invalid',
    type: 'abc',
    prompt: 'Pytanie z błędnymi danymi',
    invalid: true,
    errors: ['content.correctIndex: oczekiwano liczby od 0 do 2'],
  },
];

export const FICTIONAL_QUIZ: QuizDto = {
  slug: 'testowy-wieczor',
  title: 'Quiz testowy',
  date: '2026-01-01',
  eyebrow: 'Domek Testowy',
  sections: [
    { number: 1, name: 'Sekcja A', questions: FICTIONAL_QUESTIONS.slice(0, 5) },
    { number: 2, name: 'Sekcja B', questions: FICTIONAL_QUESTIONS.slice(5) },
  ],
};
