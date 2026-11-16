import type { TaskRefKind } from '@lifehub/domain';

/** Polish calendar days `from`…`to` (`YYYY-MM-DD`), both inclusive. */
export interface DayRange {
  from: string;
  to: string;
}

/** An object an Odwołanie points at, as its module sees it for one user. */
export interface ResolvedTaskRefTarget {
  /** The object's own name, e.g. the routine's. */
  title: string;
  /** Where clicking the Zadanie leads — an app path. */
  url: string;
  /** Polish calendar days of the asked range on which the object was done. */
  doneDays: ReadonlySet<string>;
}

/**
 * Rozwiązywacz Odwołań of one kind (#125, decisions #103). Code, not data —
 * it lives in the source module and reads that module's tables; the source
 * module knows nothing of Plan dnia. Plan dnia asks once per read for every
 * id of the kind it needs (no N+1), so implementations batch.
 */
export interface TaskRefResolver {
  readonly kind: TaskRefKind;
  /**
   * The objects among `ids` the user can see, with the days of `days` they
   * were done on (none when `days` is left out). A missing id — deleted,
   * archived, never visible — leaves its Zadanie a plain one.
   */
  resolve(
    userId: string,
    ids: readonly string[],
    days?: DayRange,
  ): Promise<ReadonlyMap<string, ResolvedTaskRefTarget>>;
  /** True when the user may point a Zadanie at the object `id`. */
  isAvailable(userId: string, id: string): Promise<boolean>;
}

/** DI token: injects the array of all registered resolvers. */
export const TASK_REF_RESOLVERS = Symbol('TASK_REF_RESOLVERS');
