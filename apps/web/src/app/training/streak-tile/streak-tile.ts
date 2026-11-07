import { Component, computed, inject, ViewEncapsulation } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import type { TrainingStreakView } from '@lifehub/domain';
import { ButtonModule } from 'primeng/button';
import { dayCountLabel } from '../../shared/attendance/attendance-labels';
import { TrainingService } from '../training.service';

/**
 * The live home-training streak (#19, ticket 003): a day counts once any home
 * training — stretching, strength, hangboard… — was fully completed. Shows the
 * current streak, the record and today's status. Loads itself, so the Kokpit
 * and the training screen can drop it in as-is.
 */
@Component({
  selector: 'lh-streak-tile',
  imports: [ButtonModule],
  templateUrl: './streak-tile.html',
  styleUrl: './streak-tile.scss',
  encapsulation: ViewEncapsulation.None,
})
export class StreakTile {
  private readonly training = inject(TrainingService);

  protected readonly streak = rxResource<TrainingStreakView, void>({
    stream: () => this.training.streak(),
  });

  /** The loaded streak, or `null` while loading or after an error. */
  private readonly view = computed(() =>
    this.streak.hasValue() ? this.streak.value() : null,
  );

  protected readonly currentLabel = computed(() => {
    const view = this.view();
    return view ? dayCountLabel(view.current) : '';
  });

  protected readonly longestLabel = computed(() => {
    const view = this.view();
    return view ? dayCountLabel(view.longest) : '';
  });

  protected readonly doneToday = computed(
    () => this.view()?.doneToday ?? false,
  );

  /** What today means for the streak: done, keep it alive, or start one. */
  protected readonly todayNote = computed(() => {
    const view = this.view();
    if (!view) return '';
    if (view.doneToday) return 'Dziś zaliczone';
    return view.current > 0
      ? 'Zrób dziś pełny trening, by utrzymać serię'
      : 'Pełny trening dziś zaczyna nową serię';
  });
}
