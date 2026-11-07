import { httpResource } from '@angular/common/http';
import { Component, computed, signal, ViewEncapsulation } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  formatRoutineSummary,
  matchesSearch,
  routineSummary,
} from '@lifehub/domain';
import { IconField } from 'primeng/iconfield';
import { InputIcon } from 'primeng/inputicon';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { Icon } from '../../shared/icon/icon';
import { TRAINING_TYPE_LABEL } from '../routine-summary';
import { RoutineDto } from '../training.service';
import { StreakTile } from '../streak-tile/streak-tile';

/**
 * Routine list (Etap 2 — home training): the live home-training streak on top,
 * then every reusable routine as a card, linking to its session-start screen. Mirrors `goals-panel`'s httpResource
 * loading/empty/error pattern and `history`'s card styling. A search field
 * filters the cards by name (case- and diacritics-insensitive); each card has
 * an edit action and "Nowy trening" opens the editor.
 */
@Component({
  selector: 'lh-routine-list',
  imports: [
    ButtonModule,
    Icon,
    IconField,
    InputIcon,
    InputTextModule,
    RouterLink,
    StreakTile,
  ],
  templateUrl: './routine-list.html',
  styleUrl: './routine-list.scss',
  encapsulation: ViewEncapsulation.None,
})
export class RoutineList {
  protected readonly routines = httpResource<RoutineDto[]>(
    () => '/api/training/routines',
    { defaultValue: [] },
  );

  protected readonly search = signal('');

  /** The routines whose name matches the search text. */
  protected readonly filteredRoutines = computed(() => {
    const query = this.search();
    return this.routines
      .value()
      .filter((routine) => matchesSearch(routine.name, query));
  });

  protected typeLabel(type: RoutineDto['type']): string {
    return TRAINING_TYPE_LABEL[type];
  }

  protected summary(routine: RoutineDto): string {
    return formatRoutineSummary(routineSummary(routine.items));
  }
}
