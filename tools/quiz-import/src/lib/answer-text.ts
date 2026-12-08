// Reguły przekładu tekstów z banku YAML na dane typu (#139). Czyste funkcje: błąd to wyjątek
// `TranslationError` z komunikatem po polsku, który import dopisuje do listy błędów pytania.

import type { AnswerHeadline, TrophyEntry } from '@lifehub/quiz-contract';

export class TranslationError extends Error {}

// region nawias na końcu odpowiedzi

/**
 * „Jan Testowy (99 goli)” → `{ answer: 'Jan Testowy', answerDetail: '99 goli' }`.
 * Bez końcowego nawiasu cała odpowiedź zostaje w `answer`.
 */
export function splitTrailingParenthesis(text: string): AnswerHeadline {
  const trimmed = text.trim();
  const openingIndex = findTrailingParenthesisStart(trimmed);
  if (openingIndex === undefined) {
    return { answer: trimmed };
  }
  const answer = trimmed.slice(0, openingIndex).trim();
  const answerDetail = trimmed.slice(openingIndex + 1, -1).trim();
  if (answer === '') {
    return { answer: trimmed };
  }
  return answerDetail === '' ? { answer } : { answer, answerDetail };
}

/** Indeks „(” pasującego do „)” na końcu tekstu albo undefined, gdy tekst nie kończy się nawiasem. */
function findTrailingParenthesisStart(text: string): number | undefined {
  if (!text.endsWith(')')) {
    return undefined;
  }
  let depth = 0;
  for (let index = text.length - 1; index >= 0; index--) {
    switch (text[index]) {
      case ')':
        depth++;
        break;
      case '(':
        depth--;
        if (depth === 0) {
          return index;
        }
        break;
    }
  }
  return undefined;
}

// endregion

// region ABC

interface CorrectOption {
  correctIndex: number;
  answerDetail?: string;
}

/**
 * Poprawna opcja to ta, która jest prefiksem odpowiedzi (z granicą słowa: „9” nie pasuje do
 * „90”). Gdy pasuje kilka zagnieżdżonych opcji („Klub” i „Klub Testowy”), wygrywa najdłuższa.
 * Reszta odpowiedzi bez separatora „–”/„-” i bez otaczającego nawiasu to `answerDetail`.
 */
export function findCorrectOption(
  options: readonly string[],
  answer: string,
): CorrectOption {
  const trimmedAnswer = answer.trim();
  const matches = options
    .map((option, index) => ({ option: option.trim(), index }))
    .filter(({ option }) => isPrefixAtWordBoundary(option, trimmedAnswer))
    .sort((left, right) => right.option.length - left.option.length);
  if (matches.length === 0) {
    throw new TranslationError(
      `odpowiedź „${answer}” nie zaczyna się od żadnej z opcji`,
    );
  }
  if (
    matches.length > 1 &&
    matches[0].option.length === matches[1].option.length
  ) {
    throw new TranslationError(
      `odpowiedź „${answer}” pasuje do kilku opcji naraz`,
    );
  }
  const [best] = matches;
  const answerDetail = cleanAnswerRemainder(
    trimmedAnswer.slice(best.option.length),
  );
  return answerDetail === ''
    ? { correctIndex: best.index }
    : { correctIndex: best.index, answerDetail };
}

function isPrefixAtWordBoundary(option: string, answer: string): boolean {
  if (option === '' || !answer.startsWith(option)) {
    return false;
  }
  const nextCharacter = answer.charAt(option.length);
  return nextCharacter === '' || !/[\p{L}\p{N}]/u.test(nextCharacter);
}

function cleanAnswerRemainder(remainder: string): string {
  const withoutSeparator = remainder.trim().replace(/^[–—-]\s*/, '');
  const wrapped = findTrailingParenthesisStart(withoutSeparator) === 0;
  return (wrapped ? withoutSeparator.slice(1, -1) : withoutSeparator).trim();
}

// endregion

// region Wymień

/** Pierwsza pozycja-liczba (np. „7” w „ile klubów? wymień je”) nie jest odpowiedzią do wymienienia. */
export function dropLeadingCount(answers: readonly string[]): string[] {
  const [first, ...rest] = answers;
  return first !== undefined && /^\d+$/.test(first.trim())
    ? rest
    : [...answers];
}

// endregion

// region Wspólny klub

/** „W jakim klubie grali (…): A, B i C?” → `['A', 'B', 'C']`. Dokładnie trzech, inaczej błąd. */
export function parseCommonClubPlayers(question: string): string[] {
  const colonIndex = question.indexOf(':');
  if (colonIndex === -1) {
    throw new TranslationError(
      'w treści pytania brak dwukropka przed listą piłkarzy',
    );
  }
  const list = question
    .slice(colonIndex + 1)
    .trim()
    .replace(/\?$/, '')
    .trim();
  const lastConjunction = list.lastIndexOf(' i ');
  const normalized =
    lastConjunction === -1
      ? list
      : `${list.slice(0, lastConjunction)},${list.slice(lastConjunction + 3)}`;
  const players = normalized
    .split(',')
    .map((player) => player.trim())
    .filter((player) => player !== '');
  if (players.length !== 3) {
    throw new TranslationError(
      `oczekiwano dokładnie 3 piłkarzy w treści pytania, jest ${players.length}`,
    );
  }
  return players;
}

// endregion

// region Trofea

const SEASON_PATTERN = /^(\d{2}\/\d{2}|\d{4})$/;

/** „Mistrz Fikcji 06/07, 07/08” → `{ trophy: 'Mistrz Fikcji', seasons: ['06/07', '07/08'] }`. */
export function parseTrophyEntry(line: string): TrophyEntry {
  const [head, ...otherSeasons] = line.split(',').map((part) => part.trim());
  const headMatch = /^(.*\S)\s+(\d{2}\/\d{2}|\d{4})$/.exec(head);
  if (!headMatch) {
    throw new TranslationError(
      `trofeum „${line}”: oczekiwano nazwy, a po niej sezonów (NN/NN albo rok)`,
    );
  }
  const invalidSeason = otherSeasons.find(
    (season) => !SEASON_PATTERN.test(season),
  );
  if (invalidSeason !== undefined) {
    throw new TranslationError(
      `trofeum „${line}”: „${invalidSeason}” nie jest sezonem (NN/NN albo rok)`,
    );
  }
  return { trophy: headMatch[1], seasons: [headMatch[2], ...otherSeasons] };
}

// endregion
