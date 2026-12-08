// Składa import edycji: pytania z banku wskazane przez edycję + quiz z sekcjami. Wszystko albo
// nic — jakikolwiek błąd oznacza brak planu importu i pełną listę błędów.

import {
  QuestionTranslation,
  TranslatedQuestion,
  translateQuestion,
} from './translate-question';

export interface BankFile {
  fileName: string;
  document: unknown;
}

interface ImportedQuestion extends TranslatedQuestion {
  id: string;
}

interface ImportedQuiz {
  id: string;
  slug: string;
  title: string;
  date: string | null;
  eyebrow: string | null;
}

interface QuizPlacement {
  questionId: string;
  sectionNumber: number;
  sectionName: string;
  position: number;
}

export interface ImportPlan {
  quiz: ImportedQuiz;
  questions: ImportedQuestion[];
  placements: QuizPlacement[];
}

export interface ImportIssue {
  /** Id pytania z banku, plik banku albo „edycja”. */
  subject: string;
  message: string;
}

type ImportResult =
  | {
      ok: true;
      plan: ImportPlan;
      ignoredFields: ImportIssue[];
      warnings: ImportIssue[];
    }
  | { ok: false; errors: ImportIssue[] };

const EDITION_SUBJECT = 'edycja';
const EDITION_FIELDS = ['slug', 'title', 'date', 'eyebrow', 'rounds'];
/** Pola edycji, które świadomie pomijamy (#139: `rules` nie trafia do modelu). */
const EDITION_SKIPPED_FIELDS = ['id', 'status', 'rules'];
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

interface EditionRound {
  name: string;
  questionIds: string[];
}

interface Edition {
  slug: string;
  title: string;
  date: string | null;
  eyebrow: string | null;
  rounds: EditionRound[];
}

export function buildImport(
  bankFiles: readonly BankFile[],
  editionDocument: unknown,
  createId: () => string,
): ImportResult {
  const errors: ImportIssue[] = [];
  const ignoredFields: ImportIssue[] = [];
  const warnings: ImportIssue[] = [];

  const bank = indexBank(bankFiles, errors);
  const edition = readEdition(editionDocument, errors, ignoredFields);
  if (!edition) {
    return { ok: false, errors };
  }

  const usedIds = edition.rounds.flatMap((round) => round.questionIds);
  const translations = new Map<string, QuestionTranslation>();
  for (const sourceId of usedIds) {
    if (translations.has(sourceId)) {
      errors.push({
        subject: sourceId,
        message: 'pytanie występuje w edycji więcej niż raz',
      });
      continue;
    }
    const sources = bank.get(sourceId) ?? [];
    if (sources.length !== 1) {
      errors.push({
        subject: sourceId,
        message:
          sources.length === 0
            ? 'brak pytania w banku'
            : `pytanie występuje w banku ${sources.length} razy`,
      });
      continue;
    }
    const translation = translateQuestion(sources[0]);
    translations.set(sourceId, translation);
    const toIssue = (message: string) => ({ subject: sourceId, message });
    errors.push(...translation.errors.map(toIssue));
    warnings.push(...translation.warnings.map(toIssue));
    if (translation.ignoredFields.length > 0) {
      ignoredFields.push(toIssue(translation.ignoredFields.join(', ')));
    }
  }
  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const questions = usedIds.map((sourceId) => ({
    id: createId(),
    ...(translations.get(sourceId)?.question as TranslatedQuestion),
  }));
  const idsBySource = new Map(
    questions.map((question) => [question.sourceId, question.id]),
  );
  const placements = edition.rounds.flatMap((round, roundIndex) =>
    round.questionIds.map((sourceId, questionIndex) => ({
      questionId: idsBySource.get(sourceId) as string,
      sectionNumber: roundIndex + 1,
      sectionName: round.name,
      position: questionIndex + 1,
    })),
  );
  const { slug, title, date, eyebrow } = edition;
  return {
    ok: true,
    plan: {
      quiz: { id: createId(), slug, title, date, eyebrow },
      questions,
      placements,
    },
    ignoredFields,
    warnings,
  };
}

// region bank

function indexBank(
  bankFiles: readonly BankFile[],
  errors: ImportIssue[],
): Map<string, Record<string, unknown>[]> {
  const bank = new Map<string, Record<string, unknown>[]>();
  for (const { fileName, document } of bankFiles) {
    const questions = isRecord(document) ? document['questions'] : undefined;
    if (!Array.isArray(questions)) {
      errors.push({
        subject: fileName,
        message: 'plik banku bez listy questions',
      });
      continue;
    }
    for (const question of questions) {
      if (!isRecord(question) || typeof question['id'] !== 'string') {
        errors.push({ subject: fileName, message: 'pytanie bez id' });
        continue;
      }
      const sameId = bank.get(question['id']) ?? [];
      bank.set(question['id'], [...sameId, question]);
    }
  }
  return bank;
}

// endregion

// region edycja

function readEdition(
  document: unknown,
  errors: ImportIssue[],
  ignoredFields: ImportIssue[],
): Edition | undefined {
  const fail = (message: string) => {
    errors.push({ subject: EDITION_SUBJECT, message });
    return undefined;
  };
  if (!isRecord(document)) {
    return fail('oczekiwano obiektu');
  }
  const unknownFields = Object.keys(document).filter(
    (field) =>
      !EDITION_FIELDS.includes(field) &&
      !EDITION_SKIPPED_FIELDS.includes(field),
  );
  const skippedFields = Object.keys(document).filter(
    (field) => !EDITION_FIELDS.includes(field),
  );
  if (skippedFields.length > 0) {
    ignoredFields.push({
      subject: EDITION_SUBJECT,
      message: skippedFields.join(', '),
    });
  }
  const { slug, title, date, eyebrow, rounds } = document;
  const errorCount = errors.length;
  if (unknownFields.length > 0) {
    // Nieznane pole edycji to najpewniej literówka w metadanych — lepiej przerwać niż zgubić.
    fail(`nieznane pola: ${unknownFields.join(', ')}`);
  }
  if (!isNonEmptyText(slug) || !/^[a-z0-9-]+$/.test(slug)) {
    fail('slug: oczekiwano tekstu z małych liter, cyfr i myślników');
  }
  if (!isNonEmptyText(title)) {
    fail('title: oczekiwano niepustego tekstu');
  }
  if (
    date !== undefined &&
    date !== null &&
    (typeof date !== 'string' || !DATE_PATTERN.test(date))
  ) {
    fail('date: oczekiwano daty RRRR-MM-DD');
  }
  if (eyebrow !== undefined && eyebrow !== null && !isNonEmptyText(eyebrow)) {
    fail('eyebrow: oczekiwano niepustego tekstu');
  }
  const editionRounds = readRounds(rounds, fail);
  if (errors.length > errorCount || !editionRounds) {
    return undefined;
  }
  return {
    slug: slug as string,
    title: title as string,
    date: (date as string | undefined) ?? null,
    eyebrow: (eyebrow as string | undefined) ?? null,
    rounds: editionRounds,
  };
}

function readRounds(
  rounds: unknown,
  fail: (message: string) => undefined,
): EditionRound[] | undefined {
  if (!Array.isArray(rounds) || rounds.length === 0) {
    return fail('rounds: oczekiwano niepustej listy sekcji');
  }
  const read = rounds.map((round, index): EditionRound | undefined => {
    const path = `rounds[${index}]`;
    if (!isRecord(round) || !isNonEmptyText(round['name'])) {
      return fail(`${path}.name: oczekiwano niepustego tekstu`);
    }
    const questionIds = round['questions'];
    if (
      !Array.isArray(questionIds) ||
      questionIds.length === 0 ||
      !questionIds.every(isNonEmptyText)
    ) {
      return fail(`${path}.questions: oczekiwano niepustej listy id pytań`);
    }
    return { name: round['name'], questionIds };
  });
  return read.every((round) => round !== undefined)
    ? (read as EditionRound[])
    : undefined;
}

// endregion

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyText(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}
