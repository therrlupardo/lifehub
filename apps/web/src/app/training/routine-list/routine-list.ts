import { httpResource } from '@angular/common/http';
import { Component, ViewEncapsulation } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { TrainingType } from '@lifehub/domain';
import { routineSummary } from '../routine-summary';
import { RoutineDto } from '../training.service';

const TYPE_LABEL: Record<TrainingType, string> = {
  stretching: 'Rozciąganie',
  strength: 'Siła',
  hangboard: 'Hangboard',
};

/**
 * Routine list (Etap 2 — home training): every reusable routine as a card,
 * linking to its session-start screen. Mirrors `goals-panel`'s httpResource
 * loading/empty/error pattern and `history`'s card styling.
 */
@Component({
  selector: 'lh-routine-list',
  imports: [RouterLink],
  templateUrl: './routine-list.html',
  styleUrl: './routine-list.scss',
  encapsulation: ViewEncapsulation.None,
})
export class RoutineList {
  protected readonly routines = httpResource<RoutineDto[]>(
    () => '/api/training/routines',
    { defaultValue: [] },
  );

  protected typeLabel(type: TrainingType): string {
    return TYPE_LABEL[type];
  }

  protected summary(routine: RoutineDto) {
    return routineSummary(routine.items);
  }
}
