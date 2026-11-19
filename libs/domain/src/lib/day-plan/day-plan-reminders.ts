import { countWithNoun, type PolishNounForms } from '../polish-plural';

/**
 * The text of the two Plan dnia Przypomnienia (#126, decisions #105) — built
 * by the scheduler from the user's plan and shown as a sample in the
 * reminder form's preview, so both read the same.
 */

/** What a Plan dnia push shows. */
export interface DayPlanReminderText {
  title: string;
  body: string;
}

/** Titles Poranny przegląd lists before folding the rest into "+N więcej". */
const MORNING_REVIEW_LISTED_TITLES = 7;

const TASK_FORMS: PolishNounForms = {
  one: 'zadanie',
  few: 'zadania',
  many: 'zadań',
};

/**
 * Poranny przegląd: "Dziś: N zadań" over the titles still to do, one per
 * line — at most 7, then "+N więcej". `null` when nothing is left to do
 * (no plan, an empty one, or everything done): no push.
 */
export function morningReviewText(
  titlesToDo: readonly string[],
): DayPlanReminderText | null {
  if (!titlesToDo.length) return null;
  const listed = titlesToDo.slice(0, MORNING_REVIEW_LISTED_TITLES);
  const hidden = titlesToDo.length - listed.length;
  return {
    title: `Dziś: ${countWithNoun(titlesToDo.length, TASK_FORMS)}`,
    body: [...listed, ...(hidden > 0 ? [`+${hidden} więcej`] : [])].join('\n'),
  };
}

/**
 * Wieczorne planowanie: "Ułóż plan na jutro", with "N zadań do nadrobienia"
 * when planning tomorrow has Nadrobienie suggestions. Whether it goes out at
 * all (not when tomorrow is already Ułożony) is the caller's call.
 */
export function eveningPlanningText(catchUpCount: number): DayPlanReminderText {
  return {
    title: 'Ułóż plan na jutro',
    body:
      catchUpCount > 0
        ? `${countWithNoun(catchUpCount, TASK_FORMS)} do nadrobienia`
        : '',
  };
}
