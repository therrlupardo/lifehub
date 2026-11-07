import { httpResource } from '@angular/common/http';
import { Component, ViewEncapsulation } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formatRoutineSummary, routineSummary } from '@lifehub/domain';
import { TRAINING_TYPE_LABEL } from '../routine-summary';
import { RoutineDto } from '../training.service';
import { StreakTile } from '../streak-tile/streak-tile';

/**
 * Routine list (Etap 2 — home training): the live home-training streak on top,
 * then every reusable routine as a card, linking to its session-start screen. Mirrors `goals-panel`'s httpResource
 * loading/empty/error pattern and `history`'s card styling.
 */
@Component({
  selector: 'lh-routine-list',
  imports: [RouterLink, StreakTile],
  templateUrl: './routine-list.html',
  styleUrl: './routine-list.scss',
  encapsulation: ViewEncapsulation.None,
})
export class RoutineList {
  protected readonly routines = httpResource<RoutineDto[]>(
    () => '/api/training/routines',
    { defaultValue: [] },
  );

  protected typeLabel(type: RoutineDto['type']): string {
    return TRAINING_TYPE_LABEL[type];
  }

  protected summary(routine: RoutineDto): string {
    return formatRoutineSummary(routineSummary(routine.items));
  }
}
