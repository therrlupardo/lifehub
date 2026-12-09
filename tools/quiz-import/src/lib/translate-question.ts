// Przekład jednego pytania z banku YAML na wiersz `quiz."Question"` (#139). Zbiera wszystkie
// błędy pytania naraz; treść typu na końcu przechodzi przez walidator kontraktu.

import {
  isQuestionType,
  QUESTION_IMAGE_MIME_TYPES,
  QuestionImageRole,
  QuestionType,
  TypedContent,
  validateQuestionContent,
} from '@lifehub/quiz-contract';
import {
  dropLeadingCount,
  findCorrectOption,
  parseCommonClubPlayers,
  parseTrophyEntry,
  splitTrailingParenthesis,
  TranslationError,
} from './answer-text';

export interface TranslatedQuestion {
  sourceId: string;
  type: QuestionType;
  prompt: string;
  scoring: string;
  points: number;
  difficulty: number | null;
  asOf: string | null;
  notes: string | null;
  content: TypedContent['content'];
  needsVerification: boolean;
  images: QuestionImageSource[];
}

/** Zdjęcie pytania: ścieżka względem repo quizu; bajty czyta dopiero main.ts. */
export interface QuestionImageSource {
  role: QuestionImageRole;
  path: string;
  mimeType: string;
}

export interface QuestionTranslation {
  question?: TranslatedQuestion;
  errors: string[];
  /** Pola z treścią, których import nie przenosi (np. `media`). */
  ignoredFields: string[];
  /** Uwagi, które nie blokują importu (np. odcięty dopisek w odpowiedzi Trofeów). */
  warnings: string[];
}

export const VERIFICATION_MARKER = 'Do sprawdzenia';

const CAREER_PROMPT = 'Czyje to wojaże?';
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Pola wspólne dla każdego typu: metadane banku albo pola przenoszone do wiersza pytania. */
const COMMON_FIELDS = [
  'id',
  'status',
  'used_in',
  'valid_until',
  'type',
  'difficulty',
  'question',
  'scoring',
  'points',
  'answer',
  'notes',
  'as_of',
  'verify',
  'image',
  'answer_image',
];

/** Pole YAML-a ze ścieżką zdjęcia → rola zdjęcia w bazie. */
const IMAGE_FIELDS: Record<string, QuestionImageRole> = {
  image: 'question',
  answer_image: 'answer',
};

const TYPE_FIELDS: Record<QuestionType, readonly string[]> = {
  'kim-jestem': [],
  otwarte: [],
  abc: ['options'],
  wymien: ['required'],
  'wspolny-klub': [],
  trofea: ['list'],
  wojaze: ['stints'],
  statystyki: ['columns', 'rows'],
  sklady: ['match', 'home', 'away'],
};

export function translateQuestion(
  source: Record<string, unknown>,
): QuestionTranslation {
  const errors: string[] = [];
  const warnings: string[] = [];
  const sourceId = String(source['id']);

  const status = source['status'];
  if (status !== 'approved') {
    errors.push(
      `status: „${String(status)}” — importujemy tylko pytania approved`,
    );
  }

  const yamlType = source['type'];
  const type = yamlType === 'liczba' ? 'otwarte' : yamlType;
  if (typeof type !== 'string' || !isQuestionType(type)) {
    errors.push(`type: nieznany typ pytania „${String(yamlType)}”`);
    return { errors, ignoredFields: [], warnings };
  }

  const ignoredFields = Object.keys(source).filter(
    (field) =>
      !COMMON_FIELDS.includes(field) && !TYPE_FIELDS[type].includes(field),
  );
  const prompt = collect(errors, () => readPrompt(type, source));
  const points = collect(errors, () =>
    readInteger(source['points'], 'points', 1),
  );
  const scoring = collect(errors, () =>
    source['scoring'] === undefined
      ? `${String(source['points'])} pkt`
      : readText(source['scoring'], 'scoring'),
  );
  const difficulty = collect(errors, () =>
    source['difficulty'] === undefined || source['difficulty'] === null
      ? null
      : readInteger(source['difficulty'], 'difficulty', 1),
  );
  const asOf = collect(errors, () => readDate(source['as_of'], 'as_of'));
  const needsVerification = collect(errors, () => readVerify(source['verify']));
  const notes = collect(errors, () =>
    composeNotes(source['notes'], needsVerification === true),
  );
  const images = collect(errors, () => readImages(source));
  const rawContent = collect(errors, () =>
    buildContent(type, source, warnings),
  );

  if (rawContent !== undefined) {
    const validation = validateQuestionContent(type, rawContent);
    if (validation.valid) {
      if (
        errors.length === 0 &&
        prompt !== undefined &&
        points !== undefined &&
        scoring !== undefined &&
        difficulty !== undefined &&
        asOf !== undefined &&
        needsVerification !== undefined &&
        notes !== undefined &&
        images !== undefined
      ) {
        return {
          question: {
            sourceId,
            type,
            prompt,
            scoring,
            points,
            difficulty,
            asOf,
            notes,
            content: validation.value.content,
            needsVerification,
            images,
          },
          errors,
          ignoredFields,
          warnings,
        };
      }
    } else {
      errors.push(...validation.errors);
    }
  }
  return { errors, ignoredFields, warnings };
}

// region pola wiersza pytania

function collect<Value>(
  errors: string[],
  read: () => Value,
): Value | undefined {
  try {
    return read();
  } catch (error) {
    if (error instanceof TranslationError) {
      errors.push(error.message);
      return undefined;
    }
    throw error;
  }
}

function readPrompt(type: QuestionType, source: Record<string, unknown>) {
  if (type === 'wojaze' && source['question'] === undefined) {
    return CAREER_PROMPT;
  }
  return readText(source['question'], 'question').trim();
}

function readText(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new TranslationError(`${field}: oczekiwano niepustego tekstu`);
  }
  return value;
}

/** Odpowiedź tekstowa; liczba z YAML-a (`answer: 7`) to też poprawna odpowiedź. */
function readAnswerText(value: unknown, field: string): string {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  return readText(value, field).trim();
}

function readInteger(value: unknown, field: string, minimum: number): number {
  if (!Number.isInteger(value) || (value as number) < minimum) {
    throw new TranslationError(
      `${field}: oczekiwano liczby całkowitej ≥ ${minimum}`,
    );
  }
  return value as number;
}

function readDate(value: unknown, field: string): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) {
    throw new TranslationError(`${field}: oczekiwano daty RRRR-MM-DD`);
  }
  return value;
}

function readVerify(value: unknown): boolean {
  if (value === undefined) {
    return false;
  }
  if (typeof value !== 'boolean') {
    throw new TranslationError('verify: oczekiwano true albo false');
  }
  return value;
}

function readImages(source: Record<string, unknown>): QuestionImageSource[] {
  return Object.entries(IMAGE_FIELDS).flatMap(([field, role]) => {
    const value = source[field];
    if (value === undefined || value === null) {
      return [];
    }
    const path = readText(value, field).trim();
    if (path.startsWith('/') || path.split('/').includes('..')) {
      throw new TranslationError(
        `${field}: oczekiwano ścieżki względem repo quizu, np. zdjecia/pl-11.webp`,
      );
    }
    const extension = path.split('.').pop()?.toLowerCase() ?? '';
    const mimeType = QUESTION_IMAGE_MIME_TYPES[extension];
    if (mimeType === undefined) {
      throw new TranslationError(
        `${field}: nieobsługiwany format „${extension}” — dozwolone: ${Object.keys(QUESTION_IMAGE_MIME_TYPES).join(', ')}`,
      );
    }
    return [{ role, path, mimeType }];
  });
}

function composeNotes(value: unknown, needsVerification: boolean) {
  const notes =
    value === undefined || value === null
      ? undefined
      : readText(value, 'notes').trim();
  const parts = [needsVerification ? VERIFICATION_MARKER : undefined, notes];
  const joined = parts.filter((part) => part !== undefined).join('\n\n');
  return joined === '' ? null : joined;
}

// endregion

// region dane typu

function buildContent(
  type: QuestionType,
  source: Record<string, unknown>,
  warnings: string[],
): unknown {
  switch (type) {
    case 'kim-jestem':
    case 'otwarte':
      return splitTrailingParenthesis(
        readAnswerText(source['answer'], 'answer'),
      );
    case 'abc': {
      const { options, optionDetails } = splitOptionDetails(
        readTextList(source['options'], 'options'),
      );
      return {
        options,
        ...findCorrectOption(
          options,
          readAnswerText(source['answer'], 'answer'),
        ),
        ...(optionDetails !== undefined && { optionDetails }),
      };
    }
    case 'wymien': {
      const answers = dropLeadingCount(
        readTextList(source['answer'], 'answer'),
      );
      return source['required'] === undefined
        ? { answers }
        : { answers, required: source['required'] };
    }
    case 'wspolny-klub':
      return {
        players: parseCommonClubPlayers(
          readText(source['question'], 'question'),
        ),
        answer: readAnswerText(source['answer'], 'answer'),
      };
    case 'trofea':
      return buildTrophies(source, warnings);
    case 'wojaze':
      return {
        stints: source['stints'],
        answer: readAnswerText(source['answer'], 'answer'),
      };
    case 'statystyki':
      return {
        ...splitTrailingParenthesis(readAnswerText(source['answer'], 'answer')),
        columns: source['columns'],
        rows: source['rows'],
      };
    case 'sklady':
      checkHiddenPlayers(source);
      return {
        match: source['match'],
        home: source['home'],
        away: source['away'],
      };
  }
}

/**
 * Nawias na końcu opcji ABC („Kowalski (15)”) to dopisek pokazywany dopiero na odpowiedzi; ma go
 * każda opcja albo żadna, żeby na odpowiedzi nie zostały puste miejsca.
 */
function splitOptionDetails(rawOptions: string[]): {
  options: string[];
  optionDetails?: string[];
} {
  const split = rawOptions.map(splitTrailingParenthesis);
  const options = split.map((option) => option.answer);
  const details = split.map((option) => option.answerDetail);
  if (details.every((detail) => detail === undefined)) {
    return { options };
  }
  if (details.some((detail) => detail === undefined)) {
    throw new TranslationError(
      'options: dopisek w nawiasie musi mieć każda opcja albo żadna',
    );
  }
  return { options, optionDetails: details as string[] };
}

function readTextList(value: unknown, field: string): string[] {
  if (!Array.isArray(value)) {
    throw new TranslationError(`${field}: oczekiwano listy`);
  }
  return value.map((item, index) => readAnswerText(item, `${field}[${index}]`));
}

function buildTrophies(source: Record<string, unknown>, warnings: string[]) {
  const trophies = readTextList(source['list'], 'list').map(parseTrophyEntry);
  const { answer, answerDetail } = splitTrailingParenthesis(
    readAnswerText(source['answer'], 'answer'),
  );
  if (answerDetail !== undefined) {
    warnings.push(
      `answer: Trofea nie mają doprecyzowania — pominięto „(${answerDetail})”`,
    );
  }
  return { trophies, answer };
}

/** Lista `answer` w Składach powtarza zakrytych zawodników — musi się zgadzać z `hidden`. */
function checkHiddenPlayers(source: Record<string, unknown>): void {
  if (source['answer'] === undefined) {
    return;
  }
  const expected = readTextList(source['answer'], 'answer');
  const hiddenNames = [
    ...hiddenPlayerNames(source['home']),
    ...hiddenPlayerNames(source['away']),
  ];
  const missingInHidden = subtractNames(expected, hiddenNames);
  const missingInAnswer = subtractNames(hiddenNames, expected);
  if (missingInHidden.length > 0 || missingInAnswer.length > 0) {
    throw new TranslationError(
      `answer: lista odpowiedzi nie zgadza się z zakrytymi zawodnikami (hidden) — ` +
        `tylko w answer: [${missingInHidden.join(', ')}], ` +
        `tylko w hidden: [${missingInAnswer.join(', ')}]`,
    );
  }
}

function hiddenPlayerNames(lineup: unknown): string[] {
  if (typeof lineup !== 'object' || lineup === null) {
    return [];
  }
  const { players, hidden } = lineup as Record<string, unknown>;
  if (!Array.isArray(players) || !Array.isArray(hidden)) {
    return [];
  }
  return hidden.map((index) => {
    const player: unknown = players[index];
    const name =
      typeof player === 'object' && player !== null
        ? (player as Record<string, unknown>)['name']
        : undefined;
    return typeof name === 'string' ? name.trim() : `#${String(index)}`;
  });
}

/** Nazwiska z `names`, których brak w `other` (z krotnością). */
function subtractNames(names: string[], other: string[]): string[] {
  const remaining = [...other];
  return names.filter((name) => {
    const index = remaining.indexOf(name.trim());
    if (index === -1) {
      return true;
    }
    remaining.splice(index, 1);
    return false;
  });
}

// endregion
