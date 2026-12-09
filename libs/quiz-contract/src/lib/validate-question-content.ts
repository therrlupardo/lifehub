import { ContentReader, ContentRecord } from './content-reader';
import {
  AnswerHeadline,
  CARD_SEQUENCES,
  CareerContent,
  CareerStint,
  CommonClubContent,
  LIST_ANSWERS_LIMIT,
  Lineup,
  LineupPlayer,
  LineupsContent,
  ListAnswersContent,
  MatchHeader,
  MultipleChoiceContent,
  PENALTY_OUTCOMES,
  QUESTION_TYPES,
  QuestionType,
  STATISTICS_COLUMN_KINDS,
  StatisticsCell,
  StatisticsColumn,
  StatisticsColumnKind,
  StatisticsContent,
  TrophiesContent,
  TrophyEntry,
  TypedContent,
} from './question-content';

export type ContentValidationResult =
  { valid: true; value: TypedContent } | { valid: false; errors: string[] };

export function isQuestionType(type: string): type is QuestionType {
  return (QUESTION_TYPES as readonly string[]).includes(type);
}

/**
 * Sprawdza `content` pytania danego typu. Ścisło: brak wymaganego pola, zły kształt albo
 * nieznane pole to błąd. Używają import (wszystko albo nic) i API (pytanie oznaczone `invalid`).
 */
export function validateQuestionContent(
  type: string,
  content: unknown,
): ContentValidationResult {
  if (!isQuestionType(type)) {
    return {
      valid: false,
      errors: [`type: nieznany typ pytania „${type}”`],
    };
  }
  const reader = new ContentReader();
  const value = readTypedContent(reader, type, content);
  if (reader.errors.length > 0 || value === undefined) {
    return {
      valid: false,
      errors:
        reader.errors.length > 0 ? reader.errors : ['content: błędne dane'],
    };
  }
  return { valid: true, value };
}

function readTypedContent(
  reader: ContentReader,
  type: QuestionType,
  content: unknown,
): TypedContent | undefined {
  switch (type) {
    case 'kim-jestem':
    case 'otwarte': {
      const headline = readAnswerHeadline(reader, content);
      return headline && { type, content: headline };
    }
    case 'abc': {
      const multipleChoice = readMultipleChoice(reader, content);
      return multipleChoice && { type, content: multipleChoice };
    }
    case 'wymien': {
      const listAnswers = readListAnswers(reader, content);
      return listAnswers && { type, content: listAnswers };
    }
    case 'wspolny-klub': {
      const commonClub = readCommonClub(reader, content);
      return commonClub && { type, content: commonClub };
    }
    case 'trofea': {
      const trophies = readTrophies(reader, content);
      return trophies && { type, content: trophies };
    }
    case 'wojaze': {
      const career = readCareer(reader, content);
      return career && { type, content: career };
    }
    case 'statystyki': {
      const statistics = readStatistics(reader, content);
      return statistics && { type, content: statistics };
    }
    case 'sklady': {
      const lineups = readLineups(reader, content);
      return lineups && { type, content: lineups };
    }
  }
}

// region typy tekstowe

function readAnswerHeadline(
  reader: ContentReader,
  content: unknown,
): AnswerHeadline | undefined {
  const record = reader.record(content, 'content', ['answer', 'answerDetail']);
  return record && readHeadlineFields(reader, record);
}

function readHeadlineFields(
  reader: ContentReader,
  record: ContentRecord,
): AnswerHeadline | undefined {
  const answer = reader.text(record['answer'], 'content.answer');
  const answerDetail = reader.optionalText(
    record['answerDetail'],
    'content.answerDetail',
  );
  return answer === undefined
    ? undefined
    : { answer, ...(answerDetail !== undefined && { answerDetail }) };
}

function readMultipleChoice(
  reader: ContentReader,
  content: unknown,
): MultipleChoiceContent | undefined {
  const record = reader.record(content, 'content', [
    'options',
    'correctIndex',
    'answerDetail',
    'optionDetails',
  ]);
  if (!record) {
    return undefined;
  }
  const options = reader.textList(record['options'], 'content.options', 2, 4);
  const correctIndex = reader.integer(
    record['correctIndex'],
    'content.correctIndex',
    0,
    options ? options.length - 1 : 3,
  );
  const answerDetail = reader.optionalText(
    record['answerDetail'],
    'content.answerDetail',
  );
  const optionDetails =
    record['optionDetails'] === undefined
      ? undefined
      : reader.textList(
          record['optionDetails'],
          'content.optionDetails',
          options?.length ?? 2,
          options?.length ?? 4,
        );
  if (
    !options ||
    correctIndex === undefined ||
    (record['optionDetails'] !== undefined && !optionDetails)
  ) {
    return undefined;
  }
  return {
    options,
    correctIndex,
    ...(answerDetail !== undefined && { answerDetail }),
    ...(optionDetails !== undefined && { optionDetails }),
  };
}

function readListAnswers(
  reader: ContentReader,
  content: unknown,
): ListAnswersContent | undefined {
  const record = reader.record(content, 'content', ['required', 'answers']);
  if (!record) {
    return undefined;
  }
  const answers = reader.textList(
    record['answers'],
    'content.answers',
    1,
    LIST_ANSWERS_LIMIT,
  );
  const required =
    record['required'] === undefined
      ? undefined
      : reader.integer(
          record['required'],
          'content.required',
          1,
          answers ? answers.length : LIST_ANSWERS_LIMIT,
        );
  return answers && { answers, ...(required !== undefined && { required }) };
}

function readCommonClub(
  reader: ContentReader,
  content: unknown,
): CommonClubContent | undefined {
  const record = reader.record(content, 'content', ['players', 'answer']);
  if (!record) {
    return undefined;
  }
  const players = reader.textList(record['players'], 'content.players', 3, 3);
  const answer = reader.text(record['answer'], 'content.answer');
  return players && answer ? { players, answer } : undefined;
}

function readTrophies(
  reader: ContentReader,
  content: unknown,
): TrophiesContent | undefined {
  const record = reader.record(content, 'content', ['trophies', 'answer']);
  if (!record) {
    return undefined;
  }
  const items = reader.list(record['trophies'], 'content.trophies', 1);
  const trophies = items?.map((item, index) =>
    readTrophyEntry(reader, item, `content.trophies[${index}]`),
  );
  const answer = reader.text(record['answer'], 'content.answer');
  if (!trophies || !answer || trophies.some((entry) => !entry)) {
    return undefined;
  }
  return { trophies: trophies as TrophyEntry[], answer };
}

function readTrophyEntry(
  reader: ContentReader,
  value: unknown,
  path: string,
): TrophyEntry | undefined {
  const record = reader.record(value, path, ['trophy', 'seasons']);
  if (!record) {
    return undefined;
  }
  const trophy = reader.text(record['trophy'], `${path}.trophy`);
  const seasons = reader.textList(record['seasons'], `${path}.seasons`, 1);
  return trophy && seasons ? { trophy, seasons } : undefined;
}

// endregion

// region wojaże

function readCareer(
  reader: ContentReader,
  content: unknown,
): CareerContent | undefined {
  const record = reader.record(content, 'content', ['stints', 'answer']);
  if (!record) {
    return undefined;
  }
  const items = reader.list(record['stints'], 'content.stints', 1);
  const stints = items?.map((item, index) =>
    readStint(reader, item, `content.stints[${index}]`),
  );
  const answer = reader.text(record['answer'], 'content.answer');
  if (!stints || !answer || stints.some((stint) => !stint)) {
    return undefined;
  }
  return { stints: stints as CareerStint[], answer };
}

function readStint(
  reader: ContentReader,
  value: unknown,
  path: string,
): CareerStint | undefined {
  const record = reader.record(value, path, ['club', 'from', 'to', 'loan']);
  if (!record) {
    return undefined;
  }
  const club = reader.text(record['club'], `${path}.club`);
  const from = reader.integer(record['from'], `${path}.from`, 1850, 2100);
  const to =
    record['to'] === undefined
      ? undefined
      : reader.integer(record['to'], `${path}.to`, from ?? 1850, 2100);
  const loan = reader.optionalBoolean(record['loan'], `${path}.loan`);
  if (
    !club ||
    from === undefined ||
    (record['to'] !== undefined && to === undefined)
  ) {
    return undefined;
  }
  return {
    club,
    from,
    ...(to !== undefined && { to }),
    ...(loan !== undefined && { loan }),
  };
}

// endregion

// region statystyki

function readStatistics(
  reader: ContentReader,
  content: unknown,
): StatisticsContent | undefined {
  const record = reader.record(content, 'content', [
    'answer',
    'answerDetail',
    'columns',
    'rows',
  ]);
  if (!record) {
    return undefined;
  }
  const headline = readHeadlineFields(reader, record);
  const columnItems = reader.list(record['columns'], 'content.columns', 1);
  const columns = columnItems?.map((item, index) =>
    readColumn(reader, item, `content.columns[${index}]`),
  );
  const rowItems = reader.list(record['rows'], 'content.rows', 1);
  if (!columns || columns.some((column) => !column) || !rowItems) {
    return undefined;
  }
  const validColumns = columns as StatisticsColumn[];
  const rows = rowItems.map((row, index) =>
    readRow(reader, row, `content.rows[${index}]`, validColumns),
  );
  if (!headline || rows.some((row) => !row)) {
    return undefined;
  }
  return {
    ...headline,
    columns: validColumns,
    rows: rows as StatisticsCell[][],
  };
}

function readColumn(
  reader: ContentReader,
  value: unknown,
  path: string,
): StatisticsColumn | undefined {
  const record = reader.record(value, path, ['label', 'kind']);
  if (!record) {
    return undefined;
  }
  const label = reader.text(record['label'], `${path}.label`);
  const kind = record['kind'];
  if (
    typeof kind !== 'string' ||
    !(STATISTICS_COLUMN_KINDS as readonly string[]).includes(kind)
  ) {
    return reader.fail(
      `${path}.kind`,
      `oczekiwano jednego z: ${STATISTICS_COLUMN_KINDS.join(', ')}`,
    );
  }
  return label ? { label, kind: kind as StatisticsColumnKind } : undefined;
}

function readRow(
  reader: ContentReader,
  value: unknown,
  path: string,
  columns: StatisticsColumn[],
): StatisticsCell[] | undefined {
  const cells = reader.list(value, path, columns.length, columns.length);
  if (!cells) {
    return undefined;
  }
  const read = cells.map((cell, index) =>
    readCell(reader, cell, `${path}[${index}]`, columns[index].kind),
  );
  return read.every((cell) => cell !== undefined)
    ? (read as StatisticsCell[])
    : undefined;
}

function readCell(
  reader: ContentReader,
  value: unknown,
  path: string,
  kind: StatisticsColumnKind,
): StatisticsCell | undefined {
  switch (kind) {
    case 'text':
      return reader.text(value, path);
    case 'number':
    case 'goals':
      return reader.integer(value, path, 0);
    case 'outcome':
      return oneOf(reader, value, path, PENALTY_OUTCOMES);
    case 'cards':
      return oneOf(reader, value, path, CARD_SEQUENCES);
  }
}

function oneOf(
  reader: ContentReader,
  value: unknown,
  path: string,
  allowed: readonly string[],
): string | undefined {
  if (typeof value !== 'string' || !allowed.includes(value)) {
    return reader.fail(
      path,
      `oczekiwano jednego z: ${allowed.map((item) => `„${item}”`).join(', ')}`,
    );
  }
  return value;
}

// endregion

// region składy

const LINEUP_SIZE = 11;
const FORMATION_OUTFIELD_PLAYERS = 10;
const COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;
const FORMATION_PATTERN = /^\d(-\d)+$/;

function readLineups(
  reader: ContentReader,
  content: unknown,
): LineupsContent | undefined {
  const record = reader.record(content, 'content', ['match', 'home', 'away']);
  if (!record) {
    return undefined;
  }
  const match = readMatchHeader(reader, record['match']);
  const home = readLineup(reader, record['home'], 'content.home');
  const away = readLineup(reader, record['away'], 'content.away');
  if (home && away && home.color.toLowerCase() === away.color.toLowerCase()) {
    reader.fail('content.away.color', 'drużyny muszą mieć różne kolory');
    return undefined;
  }
  return match && home && away ? { match, home, away } : undefined;
}

function readMatchHeader(
  reader: ContentReader,
  value: unknown,
): MatchHeader | undefined {
  const keys = [
    'home',
    'away',
    'score',
    'competition',
    'date',
    'place',
  ] as const;
  const record = reader.record(value, 'content.match', keys);
  if (!record) {
    return undefined;
  }
  const texts = keys.map((key) =>
    reader.text(record[key], `content.match.${key}`),
  );
  if (texts.some((text) => text === undefined)) {
    return undefined;
  }
  const [home, away, score, competition, date, place] = texts as string[];
  return { home, away, score, competition, date, place };
}

function readLineup(
  reader: ContentReader,
  value: unknown,
  path: string,
): Lineup | undefined {
  const record = reader.record(value, path, [
    'color',
    'formation',
    'players',
    'hidden',
  ]);
  if (!record) {
    return undefined;
  }
  const color = record['color'];
  if (typeof color !== 'string' || !COLOR_PATTERN.test(color)) {
    reader.fail(`${path}.color`, 'oczekiwano koloru w formacie #rrggbb');
  }
  const formation = readFormation(
    reader,
    record['formation'],
    `${path}.formation`,
  );
  const playerItems = reader.list(
    record['players'],
    `${path}.players`,
    LINEUP_SIZE,
    LINEUP_SIZE,
  );
  const players = playerItems?.map((item, index) =>
    readLineupPlayer(reader, item, `${path}.players[${index}]`),
  );
  const hiddenItems = reader.list(record['hidden'], `${path}.hidden`, 0);
  const hidden = hiddenItems?.map((item, index) =>
    reader.integer(item, `${path}.hidden[${index}]`, 0, LINEUP_SIZE - 1),
  );
  if (hidden && new Set(hidden).size !== hidden.length) {
    reader.fail(`${path}.hidden`, 'indeksy zakrytych powtarzają się');
  }
  if (
    typeof color !== 'string' ||
    !COLOR_PATTERN.test(color) ||
    !formation ||
    !players ||
    players.some((player) => !player) ||
    !hidden ||
    hidden.some((index) => index === undefined)
  ) {
    return undefined;
  }
  return {
    color,
    formation,
    players: players as LineupPlayer[],
    hidden: hidden as number[],
  };
}

function readFormation(
  reader: ContentReader,
  value: unknown,
  path: string,
): string | undefined {
  if (typeof value !== 'string' || !FORMATION_PATTERN.test(value)) {
    return reader.fail(path, 'oczekiwano formacji w postaci np. 4-2-3-1');
  }
  const outfield = value
    .split('-')
    .reduce((sum, line) => sum + Number(line), 0);
  if (outfield !== FORMATION_OUTFIELD_PLAYERS) {
    return reader.fail(
      path,
      `linie formacji muszą sumować się do ${FORMATION_OUTFIELD_PLAYERS}, jest ${outfield}`,
    );
  }
  return value;
}

function readLineupPlayer(
  reader: ContentReader,
  value: unknown,
  path: string,
): LineupPlayer | undefined {
  const record = reader.record(value, path, ['name', 'number']);
  if (!record) {
    return undefined;
  }
  const name = reader.text(record['name'], `${path}.name`);
  const number = reader.integer(record['number'], `${path}.number`, 0, 99);
  return name && number !== undefined ? { name, number } : undefined;
}

// endregion
