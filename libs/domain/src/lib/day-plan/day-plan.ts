import { rhythmIncludesDay, type Rhythm } from '../notifications/rhythm';
import { calendarDaysBetween, shiftCalendarDay } from '../polish-calendar';

/**
 * Plan dnia rules (CONTEXT.md, decisions #102): which occurrences of Zadania
 * cykliczne a day gets, when a Zadanie reads Pominięte, the day axis summary
 * and the Nadrobienie suggestions. Pure functions over Polish calendar days
 * `YYYY-MM-DD` — "today" is always passed in, never read from a clock.
 */

/** Do zrobienia / zrobione / pominięte. */
export type TaskStatus = 'todo' | 'done' | 'skipped';

/** What a Nadrobienie suggestion became; `null` = still undecided. */
export type CatchUpOutcome = 'accepted' | 'dismissed';

/** The longest day range one axis read may ask for. */
export const MAX_DAY_RANGE_LENGTH = 62;

// region status

/**
 * The status a Zadanie of `day` reads as on `today`. A stored `todo` of a day
 * that has passed is Pominięte — derived on read, written only when the user
 * decides; it never moves to another day.
 */
export function effectiveTaskStatus(
  storedStatus: TaskStatus,
  day: string,
  today: string,
): TaskStatus {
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

/** One day's stored facts, as the axis summary needs them. */
export interface DayFacts {
  day: string;
  exists: boolean;
  planned: boolean;
  /** Stored statuses of the day's (not deleted) Zadania. */
  taskStatuses: readonly TaskStatus[];
  /** Templates with an occurrence on the day, deleted ones included. */
  materializedIds: ReadonlySet<string>;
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
 * occurrences still to be created, so the axis matches what opening the day
 * shows — without writing anything for a mere glance at the range.
 */
export function summarizeDay(
  facts: DayFacts,
  templates: readonly RecurringTaskTemplate[],
  today: string,
): DaySummary {
  const pendingOccurrences = materializesOccurrences(facts.day, today)
    ? templatesDueOn(templates, facts.day, facts.materializedIds).length
    : 0;
  return {
    date: facts.day,
    exists: facts.exists,
    planned: facts.planned,
    taskCount: facts.taskStatuses.length + pendingOccurrences,
    doneCount: facts.taskStatuses.filter((status) => status === 'done').length,
  };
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
        effectiveTaskStatus(task.status, source.day, today),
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
