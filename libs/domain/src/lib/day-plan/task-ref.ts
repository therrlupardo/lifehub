/**
 * Odwołanie (CONTEXT.md, decisions #103): a Zadanie points at an object of
 * another module that decides whether the Zadanie was done on its day and
 * where clicking it leads. The MVP knows one kind — a training routine.
 */

/** The kinds of objects a Zadanie can point at. */
export const TASK_REF_KINDS = ['routine'] as const;

export type TaskRefKind = (typeof TASK_REF_KINDS)[number];

/** An Odwołanie as stored on a Zadanie (cykliczne) and sent by the client. */
export interface TaskRef {
  kind: TaskRefKind;
  id: string;
}

export function isTaskRefKind(kind: unknown): kind is TaskRefKind {
  return TASK_REF_KINDS.some((known) => known === kind);
}

/** A stable key of an Odwołanie, for sets and maps of refs. */
export function taskRefKey(ref: TaskRef): string {
  return `${ref.kind}:${ref.id}`;
}

/** True when `ref` is among the refs done on a day (`doneRefKeys`, by `taskRefKey`). */
export function isTaskRefDone(
  ref: TaskRef | null,
  doneRefKeys: ReadonlySet<string>,
): boolean {
  return ref !== null && doneRefKeys.has(taskRefKey(ref));
}

/** The two Odwołanie columns of a stored Zadanie or Zadanie cykliczne. */
export interface TaskRefColumns {
  refKind: string | null;
  refId: string | null;
}

/**
 * The Odwołanie a row stores; `null` without one — and for a kind this
 * version does not know, which the caller should log.
 */
export function storedTaskRef(row: TaskRefColumns): TaskRef | null {
  if (!row.refKind || !row.refId || !isTaskRefKind(row.refKind)) return null;
  return { kind: row.refKind, id: row.refId };
}
