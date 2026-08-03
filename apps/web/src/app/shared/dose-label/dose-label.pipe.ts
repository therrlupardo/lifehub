import { Pipe, PipeTransform } from '@angular/core';

/** Minimal shape needed to render a routine item's "dose": either a timed
 * duration or a rep count. Structural, not `RoutineItemDto` itself, so this
 * pipe stays reusable wherever the same two fields show up. */
export interface DoseLike {
  durationS: number | null;
  reps: number | null;
}

/**
 * Formats a routine item's dose for display: `"45 s"` for a timed step, or
 * `"8 powt."` for a rep-based one. Shared so every screen that lists routine
 * items (session-start, and any future routine editor/summary) renders the
 * dose identically instead of re-deriving the same durationS/reps branch.
 *
 * Usage: `{{ item | doseLabel }}`.
 */
@Pipe({ name: 'doseLabel' })
export class DoseLabelPipe implements PipeTransform {
  transform(item: DoseLike): string {
    return item.durationS != null
      ? `${item.durationS} s`
      : `${item.reps} powt.`;
  }
}
