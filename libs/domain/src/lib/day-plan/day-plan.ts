import { rhythmIncludesDay, type Rhythm } from '../notifications/rhythm';
import { calendarDaysBetween, shiftCalendarDay } from '../polish-calendar';
import { isTaskRefDone, type TaskRef } from './task-ref';

/**
 * Plan dnia rules (CONTEXT.md, decisions #102): which occurrences of Zadania
 * cykliczne a day gets, when a Zadanie reads Pominięte, the day axis summary
 * and the Nadrobienie suggestions. Pure functions over Polish calendar days
 * `YYYY-MM-DD` — "today" is always passed in, never read from a clock, and
 * whether an Odwołanie was done on a day is resolved by the caller (#125).
 */

/** Do zrobienia / zrobione / pominięte. */
export type TaskStatus = 'todo' | 'done' | 'skipped';

/** What a Nadrobienie suggestion became; `null` = still undecided. */
export type CatchUpOutcome = 'accepted' | 'dismissed';

/** The longest day range one axis read may ask for. */
export const MAX_DAY_RANGE_LENGTH = 62;

/** Longest title of a Zadanie and a Zadanie cykliczne (trimmed). */
export const TASK_TITLE_MAX_LENGTH = 200;

/** Longest note of a Zadanie and a Zadanie cykliczne. */
export const TASK_NOTE_MAX_LENGTH = 2000;

// region status

/**
 * The status a Zadanie of `day` reads as on `today`. A Zadanie whose
 * Odwołanie was done on its day (`refDone`, e.g. the routine was completed)
 * reads `done` whatever is stored — the fact wins over a manual untick or
 * skip. Otherwise a stored `todo` of a day that has passed is Pominięte —
 * derived on read, written only when the user decides; it never moves to
 * another day.
 */
export function effectiveTaskStatus(
  storedStatus: TaskStatus,
  day: string,
  today: string,
  refDone: boolean,
): TaskStatus {
  if (refDone) return 'done';
  switch (storedStatus) {
    case 'done':
    case 'skipped':
      return storedStatus;
    case 'todo':
      return day < today ? 'skipped' : 'todo';
  }
}

// endregion

// region recurring occurrences

/** A Zadanie cykliczne as far as materialization cares. */
export interface RecurringTaskTemplate {
  id: string;
  rhythm: Rhythm;
  active: boolean;
  /** The Odwołanie its occurrences copy. */
  ref: TaskRef | null;
}

/**
 * True when reading `day` may create occurrences: today and later. A past day
 * keeps what it had — occurrences are not invented retroactively from the
 * current templates.
 */
export function materializesOccurrences(day: string, today: string): boolean {
  return day >= today;
}

/**
 * The templates that still owe `day` an occurrence: active, their Rytm hits
 * the day, and no occurrence of theirs exists on it yet (`materializedIds`
 * includes deleted occurrences, so a removed one does not come back). Keeps
 * the input order, which is the order occurrences are appended in.
 */
export function templatesDueOn<Template extends RecurringTaskTemplate>(
  templates: readonly Template[],
  day: string,
  materializedIds: ReadonlySet<string>,
): Template[] {
  return templates.filter(
    (template) =>
      template.active &&
      !materializedIds.has(template.id) &&
      rhythmIncludesDay(template.rhythm, day),
  );
}

// endregion

// region day axis

/** Every calendar day from `from` to `to`, both inclusive (empty when `to` < `from`). */
export function calendarDaysInRange(from: string, to: string): string[] {
  const length = calendarDaysBetween(from, to) + 1;
  return Array.from({ length: Math.max(length, 0) }, (_, offset) =>
    shiftCalendarDay(from, offset),
  );
}

/** A stored Zadanie as the axis summary needs it. */
export interface DayTaskFacts {
  status: TaskStatus;
  ref: TaskRef | null;
}

/** One day's stored facts, as the axis summary needs them. */
export interface DayFacts {
  day: string;
  exists: boolean;
  planned: boolean;
  /** The day's (not deleted) Zadania. */
  tasks: readonly DayTaskFacts[];
  /** Templates with an occurrence on the day, deleted ones included. */
  materializedIds: ReadonlySet<string>;
  /** Odwołania done on the day, by `taskRefKey`. */
  doneRefKeys: ReadonlySet<string>;
}

/** Per-day counts for the axis. */
export interface DaySummary {
  date: string;
  exists: boolean;
  planned: boolean;
  taskCount: number;
  doneCount: number;
}

/**
 * The axis summary of a day. Days that materialize on read also count the
 * occurrences still to be created — done already when their Odwołanie was —
 * so the axis matches what opening the day shows, without writing anything
 * for a mere glance at the range.
 */
export function summarizeDay(
  facts: DayFacts,
  templates: readonly RecurringTaskTemplate[],
  today: string,
): DaySummary {
  const pendingOccurrences = pendingOccurrencesOf(facts, templates, today);
  const doneTasks = facts.tasks.filter(
    (task) => storedTaskStatus(task, facts, today) === 'done',
  );
  const donePendingOccurrences = pendingOccurrences.filter((template) =>
    isTaskRefDone(template.ref, facts.doneRefKeys),
  );
  return {
    date: facts.day,
    exists: facts.exists,
    planned: facts.planned,
    taskCount: facts.tasks.length + pendingOccurrences.length,
    doneCount: doneTasks.length + donePendingOccurrences.length,
  };
}

/**
 * What is still to do on a day, as opening it would show it: the stored
 * Zadania reading `todo` in their order, then the occurrences still to be
 * created (in template order) whose Odwołanie was not done — without writing
 * anything. Poranny przegląd lists these (#126).
 */
export function tasksToDo<
  Task extends DayTaskFacts,
  Template extends RecurringTaskTemplate,
>(
  facts: DayFacts & { tasks: readonly Task[] },
  templates: readonly Template[],
  today: string,
): (Task | Template)[] {
  const tasks: readonly Task[] = facts.tasks;
  return [
    ...tasks.filter((task) => storedTaskStatus(task, facts, today) === 'todo'),
    ...pendingOccurrencesOf(facts, templates, today).filter(
      (template) => !isTaskRefDone(template.ref, facts.doneRefKeys),
    ),
  ];
}

/** The occurrences reading the day would still create (none for a past day). */
function pendingOccurrencesOf<Template extends RecurringTaskTemplate>(
  facts: DayFacts,
  templates: readonly Template[],
  today: string,
): Template[] {
  return materializesOccurrences(facts.day, today)
    ? templatesDueOn(templates, facts.day, facts.materializedIds)
    : [];
}

/** A stored Zadanie's status on its day as of `today`, Odwołanie included. */
function storedTaskStatus(
  task: DayTaskFacts,
  facts: DayFacts,
  today: string,
): TaskStatus {
  return effectiveTaskStatus(
    task.status,
    facts.day,
    today,
    isTaskRefDone(task.ref, facts.doneRefKeys),
  );
}

// endregion

// region catch-up (Nadrobienie)

/** A stored Zadanie as a Nadrobienie candidate. */
export interface CatchUpCandidate {
  id: string;
  status: TaskStatus;
  /** Set for an occurrence of a Zadanie cykliczne — those are never caught up. */
  recurringTaskId: string | null;
  catchUpOutcome: CatchUpOutcome | null;
  /** Its Odwołanie was done on the plan's day — then it is done, not left over. */
  refDone: boolean;
}

/** A Plan dnia with the facts Nadrobienie needs. */
export interface CatchUpSourcePlan<Task extends CatchUpCandidate> {
  day: string;
  planned: boolean;
  tasks: readonly Task[];
}

/**
 * The Nadrobienie suggestions for planning `targetDay`: one-off Zadania left
 * undone in the **last Ułożony plan before** `targetDay` — Pominięte ones, and
 * on the day of planning also today's still to-do ones. Unplanned plans give
 * nothing (their leftovers lapse); a suggestion once accepted or dismissed
 * never returns. Returns the source plan's day with the tasks, in plan order.
 */
export function catchUpSuggestions<Task extends CatchUpCandidate>(
  plans: readonly CatchUpSourcePlan<Task>[],
  targetDay: string,
  today: string,
): { fromDay: string; tasks: Task[] } | null {
  const source = plans
    .filter((plan) => plan.planned && plan.day < targetDay)
    .reduce<CatchUpSourcePlan<Task> | null>(
      (latest, plan) => (!latest || plan.day > latest.day ? plan : latest),
      null,
    );
  if (!source) return null;
  const tasks = source.tasks.filter(
    (task) =>
      task.recurringTaskId === null &&
      task.catchUpOutcome === null &&
      isLeftOver(
        effectiveTaskStatus(task.status, source.day, today, task.refDone),
        source.day,
        today,
      ),
  );
  return { fromDay: source.day, tasks };
}

/** Pominięte, or — on the day itself, while it lasts — not done yet. */
function isLeftOver(status: TaskStatus, day: string, today: string): boolean {
  switch (status) {
    case 'skipped':
      return true;
    case 'todo':
      return day === today;
    case 'done':
      return false;
  }
}

// endregion
