import {
  Component,
  computed,
  inject,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import type { TrainingStreakView, TrainingType } from '@lifehub/domain';
import { ButtonModule } from 'primeng/button';
import {
  attendanceDaysLabel,
  attendancePercentLabel,
  dayCountLabel,
} from '../../shared/attendance/attendance-labels';
import { TRAINING_TYPE_LABEL } from '../routine-summary';
import { TrainingService } from '../training.service';

/**
 * The live motivational streak of one training type (#19, ticket 003) with
 * its record and this year's attendance. Loads itself, so the Kokpit and the
 * training screen can drop it in as-is.
 */
@Component({
  selector: 'lh-streak-tile',
  imports: [ButtonModule],
  templateUrl: './streak-tile.html',
  styleUrl: './streak-tile.scss',
  encapsulation: ViewEncapsulation.None,
})
export class StreakTile {
  readonly type = input<TrainingType>('stretching');

  private readonly training = inject(TrainingService);

  protected readonly streak = rxResource<TrainingStreakView, TrainingType>({
    params: () => this.type(),
    stream: ({ params }) => this.training.streak(params),
  });

  protected readonly title = computed(
    () => `Streak: ${TRAINING_TYPE_LABEL[this.type()].toLowerCase()}`,
  );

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

  /** "Frekwencja 2026: 87% · 312/358 dni". */
  protected readonly attendanceLabel = computed(() => {
    const attendance = this.view()?.attendance;
    if (!attendance) return '';
    const { year, qualifiedDays, elapsedDays } = attendance;
    return `Frekwencja ${year}: ${attendancePercentLabel(qualifiedDays, elapsedDays)} · ${attendanceDaysLabel(qualifiedDays, elapsedDays)}`;
  });
}
