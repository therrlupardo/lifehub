// SQL importu: jedna transakcja ze strażnikiem migracji. Przeznaczony dla psql:
// `psql -U quiz -d lifehub -v ON_ERROR_STOP=1 < 2026.sql`.

import type { QuestionImageRole } from '@lifehub/quiz-contract';
import type { ImportPlan } from './build-import';

const MIGRATION_GUARD_MESSAGE =
  'Brak tabel schematu quiz — najpierw uruchom migracje Prisma (quiz."Question", quiz."Quiz", quiz."QuizQuestion", quiz."QuestionImage")';

/** Zdjęcie pytania wczytane z repo quizu, gotowe do zapisania w bazie. */
export interface ImportImageFile {
  questionId: string;
  role: QuestionImageRole;
  mimeType: string;
  data: Uint8Array;
}

export function renderImportSql(
  plan: ImportPlan,
  generatedAt: Date,
  images: readonly ImportImageFile[] = [],
): string {
  const { quiz, questions, placements } = plan;
  const questionRows = questions.map(
    (question) =>
      `  -- ${question.sourceId.replace(/\s+/g, ' ')}\n  (${[
        sqlLiteral(question.id, 'uuid'),
        sqlLiteral(question.type),
        sqlLiteral(question.prompt),
        sqlLiteral(question.scoring),
        String(question.points),
        question.difficulty === null ? 'NULL' : String(question.difficulty),
        sqlLiteral(question.asOf, 'date'),
        sqlLiteral(question.notes),
        sqlLiteral(JSON.stringify(question.content), 'jsonb'),
        'now()',
      ].join(', ')})`,
  );
  const placementRows = placements.map(
    (placement) =>
      `  (${[
        sqlLiteral(quiz.id, 'uuid'),
        sqlLiteral(placement.questionId, 'uuid'),
        String(placement.sectionNumber),
        sqlLiteral(placement.sectionName),
        String(placement.position),
      ].join(', ')})`,
  );
  const imageRows = images.map(
    (image) =>
      `  (${[
        sqlLiteral(image.questionId, 'uuid'),
        sqlLiteral(image.role),
        sqlLiteral(image.mimeType),
        `decode('${Buffer.from(image.data).toString('base64')}', 'base64')`,
      ].join(', ')})`,
  );
  const imageInsert =
    imageRows.length === 0
      ? []
      : [
          'INSERT INTO quiz."QuestionImage" ("questionId", "role", "mimeType", "data") VALUES',
          `${imageRows.join(',\n')};`,
          '',
        ];
  return [
    `-- Import quizu ${quiz.slug} (${questions.length} pytań), wygenerowany przez tools/quiz-import ${generatedAt.toISOString()}.`,
    '-- Import jednorazowy: ponowne uruchomienie zatrzyma się na unikalnym slugu quizu.',
    '\\set ON_ERROR_STOP on',
    'SET standard_conforming_strings = on;',
    '',
    'BEGIN;',
    '',
    'DO $$',
    'BEGIN',
    `  IF to_regclass('quiz."Question"') IS NULL OR to_regclass('quiz."Quiz"') IS NULL OR to_regclass('quiz."QuizQuestion"') IS NULL OR to_regclass('quiz."QuestionImage"') IS NULL THEN`,
    `    RAISE EXCEPTION ${sqlLiteral(MIGRATION_GUARD_MESSAGE)};`,
    '  END IF;',
    'END $$;',
    '',
    'INSERT INTO quiz."Quiz" ("id", "slug", "title", "date", "eyebrow") VALUES',
    `  (${[
      sqlLiteral(quiz.id, 'uuid'),
      sqlLiteral(quiz.slug),
      sqlLiteral(quiz.title),
      sqlLiteral(quiz.date, 'date'),
      sqlLiteral(quiz.eyebrow),
    ].join(', ')});`,
    '',
    'INSERT INTO quiz."Question" ("id", "type", "prompt", "scoring", "points", "difficulty", "asOf", "notes", "content", "updatedAt") VALUES',
    `${questionRows.join(',\n')};`,
    '',
    ...imageInsert,
    'INSERT INTO quiz."QuizQuestion" ("quizId", "questionId", "sectionNumber", "sectionName", "position") VALUES',
    `${placementRows.join(',\n')};`,
    '',
    'COMMIT;',
    '',
  ].join('\n');
}

/** Literał tekstowy z podwojonymi apostrofami (N'Golo, Eto'o); `cast` dla uuid/date/jsonb. */
function sqlLiteral(value: string | null, cast?: string): string {
  if (value === null) {
    return 'NULL';
  }
  if (value.includes('\0')) {
    throw new Error('Tekst z bajtem NUL nie zmieści się w kolumnie Postgresa');
  }
  const quoted = `'${value.replaceAll("'", "''")}'`;
  return cast ? `${quoted}::${cast}` : quoted;
}
