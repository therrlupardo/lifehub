// Zdjęcia pytań (#138): bajty w bazie (repo jest publiczne), front dostaje tylko adres.

/** `question` — slajd pytania; `answer` — slajd odpowiedzi (bez niego zostaje zdjęcie pytania). */
export const QUESTION_IMAGE_ROLES = ['question', 'answer'] as const;

export type QuestionImageRole = (typeof QUESTION_IMAGE_ROLES)[number];

/** Obsługiwane formaty zdjęć: rozszerzenie pliku → typ MIME. */
export const QUESTION_IMAGE_MIME_TYPES: Readonly<Record<string, string>> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
};

export function isQuestionImageRole(role: string): role is QuestionImageRole {
  return (QUESTION_IMAGE_ROLES as readonly string[]).includes(role);
}

/** Adres zdjęcia w API: `GET /api/questions/:id/images/:role`. */
export function questionImageUrl(
  questionId: string,
  role: QuestionImageRole,
): string {
  return `/api/questions/${questionId}/images/${role}`;
}
