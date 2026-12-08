import { ImportPlan } from './build-import';
import { renderImportSql } from './render-sql';

const PLAN: ImportPlan = {
  quiz: {
    id: '00000000-0000-4000-8000-000000000001',
    slug: 'quiz-fikcyjny-2099',
    title: "Quiz u Eto'Fikcji",
    date: '2099-12-13',
    eyebrow: null,
  },
  questions: [
    {
      id: '00000000-0000-4000-8000-000000000002',
      sourceId: 'al-01',
      type: 'kim-jestem',
      prompt: "Kto grał z N'Fikcją?",
      scoring: '1 pkt',
      points: 1,
      difficulty: null,
      asOf: null,
      notes: null,
      content: { answer: "N'Golo Wymyślony", answerDetail: 'test' },
      needsVerification: false,
      images: [],
    },
  ],
  placements: [
    {
      questionId: '00000000-0000-4000-8000-000000000002',
      sectionNumber: 1,
      sectionName: "Grupa 'pierwsza'",
      position: 1,
    },
  ],
};

describe('renderImportSql', () => {
  const sql = renderImportSql(PLAN, new Date('2099-01-01T00:00:00Z'));

  it('wraps the import in a transaction guarded by a migration check', () => {
    const lines = sql.split('\n');
    const begin = lines.indexOf('BEGIN;');
    const guard = lines.findIndex((line) =>
      line.includes('to_regclass(\'quiz."QuizQuestion"\')'),
    );
    const firstInsert = lines.findIndex((line) => line.startsWith('INSERT'));
    expect(begin).toBeGreaterThan(-1);
    expect(guard).toBeGreaterThan(begin);
    expect(firstInsert).toBeGreaterThan(guard);
    expect(sql.trimEnd().endsWith('COMMIT;')).toBe(true);
  });

  it('doubles apostrophes in text and jsonb literals', () => {
    expect(sql).toContain("'Quiz u Eto''Fikcji'");
    expect(sql).toContain("'Kto grał z N''Fikcją?'");
    expect(sql).toContain(
      `'{"answer":"N''Golo Wymyślony","answerDetail":"test"}'::jsonb`,
    );
    expect(sql).toContain("'Grupa ''pierwsza'''");
  });

  it('writes question images as base64 bytes only when there are any', () => {
    expect(sql).not.toContain('INSERT INTO quiz."QuestionImage"');
    const withImage = renderImportSql(PLAN, new Date(), [
      {
        questionId: '00000000-0000-4000-8000-000000000002',
        role: 'question',
        mimeType: 'image/png',
        data: new Uint8Array([104, 105]),
      },
    ]);
    expect(withImage).toContain(
      "('00000000-0000-4000-8000-000000000002'::uuid, 'question', 'image/png', decode('aGk=', 'base64'));",
    );
    expect(
      withImage.indexOf('INSERT INTO quiz."QuestionImage"'),
    ).toBeGreaterThan(withImage.indexOf('INSERT INTO quiz."Question"'));
  });

  it('writes nulls, casts and updatedAt', () => {
    expect(sql).toContain(
      "('00000000-0000-4000-8000-000000000001'::uuid, 'quiz-fikcyjny-2099', 'Quiz u Eto''Fikcji', '2099-12-13'::date, NULL);",
    );
    expect(sql).toContain("'1 pkt', 1, NULL, NULL, NULL, '{");
    expect(sql).toContain('::jsonb, now())');
  });
});
