import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
  taskRefKey,
  type TaskRef,
  type TaskRefKind,
  type TaskRefTargetView,
  type TaskRefView,
} from '@lifehub/domain';
import {
  TASK_REF_RESOLVERS,
  type DayRange,
  type ResolvedTaskRefTarget,
  type TaskRefResolver,
} from './task-ref-resolver';

/**
 * The Odwołania of one read, resolved: their targets and the days each was
 * done on. A ref whose object is gone resolves to nothing — its Zadanie reads
 * as a plain one.
 */
export class TaskRefLookup {
  constructor(
    private readonly targets: ReadonlyMap<string, ResolvedTaskRefTarget>,
  ) {}

  /** The target of `ref` without a day — for Zadania cykliczne. */
  target(ref: TaskRef | null): TaskRefTargetView | null {
    const target = ref && this.targets.get(taskRefKey(ref));
    if (!ref || !target) return null;
    return { kind: ref.kind, id: ref.id, title: target.title, url: target.url };
  }

  /** The Odwołanie of a Zadanie of `day`. */
  view(ref: TaskRef | null, day: string): TaskRefView | null {
    const target = this.target(ref);
    return target ? { ...target, done: this.isDone(ref, day) } : null;
  }

  /** True when `ref`'s object was done on `day`. */
  isDone(ref: TaskRef | null, day: string): boolean {
    return Boolean(ref && this.targets.get(taskRefKey(ref))?.doneDays.has(day));
  }

  /** The `taskRefKey`s of every resolved ref done on `day`. */
  doneKeysOn(day: string): Set<string> {
    return new Set(
      [...this.targets.entries()]
        .filter(([, target]) => target.doneDays.has(day))
        .map(([key]) => key),
    );
  }
}

/**
 * Registry of the Odwołanie resolvers, indexed by kind (#125). Resolves all
 * refs of a read in one call per kind.
 */
@Injectable()
export class TaskRefResolverRegistry {
  private readonly logger = new Logger(TaskRefResolverRegistry.name);
  private readonly byKind = new Map<TaskRefKind, TaskRefResolver>();

  constructor(@Inject(TASK_REF_RESOLVERS) resolvers: TaskRefResolver[]) {
    for (const resolver of resolvers) {
      this.byKind.set(resolver.kind, resolver);
    }
  }

  /** Resolves `refs` (duplicates and nulls allowed), with done days in `days`. */
  async lookup(
    userId: string,
    refs: Iterable<TaskRef | null>,
    days?: DayRange,
  ): Promise<TaskRefLookup> {
    const idsByKind = new Map<TaskRefKind, Set<string>>();
    for (const ref of refs) {
      if (!ref) continue;
      const ids = idsByKind.get(ref.kind) ?? new Set<string>();
      ids.add(ref.id);
      idsByKind.set(ref.kind, ids);
    }
    const resolved = await Promise.all(
      [...idsByKind.entries()].map(async ([kind, ids]) => {
        const resolver = this.byKind.get(kind);
        if (!resolver) {
          this.logger.warn(
            `No resolver for Odwołanie kind ${kind} — its Zadania read as plain`,
          );
          return [];
        }
        const targets = await resolver.resolve(userId, [...ids], days);
        return [...targets.entries()].map(
          ([id, target]) => [taskRefKey({ kind, id }), target] as const,
        );
      }),
    );
    return new TaskRefLookup(new Map(resolved.flat()));
  }

  /**
   * Rejects an Odwołanie sent by the client to an object the user cannot see
   * (404); no Odwołanie (`null`, not sent) passes.
   */
  async assertAvailable(
    userId: string,
    ref: TaskRef | null | undefined,
  ): Promise<void> {
    if (!ref) return;
    const resolver = this.byKind.get(ref.kind);
    if (!resolver || !(await resolver.isAvailable(userId, ref.id))) {
      throw new NotFoundException(`${ref.kind} ${ref.id} not found`);
    }
  }
}
