import { Pipe, PipeTransform } from '@angular/core';
import type { Rhythm } from '@lifehub/domain';
import { formatRhythm } from './rhythm-labels';

/**
 * A Rytm in Polish words — "Codziennie", "Pn–Pt", "Co miesiąc: 1., ostatni".
 * Template face of `formatRhythm`.
 *
 * Usage: `{{ rule.rhythm | rhythmLabel }}`.
 */
@Pipe({ name: 'rhythmLabel' })
export class RhythmLabelPipe implements PipeTransform {
  transform(rhythm: Rhythm): string {
    return formatRhythm(rhythm);
  }
}
