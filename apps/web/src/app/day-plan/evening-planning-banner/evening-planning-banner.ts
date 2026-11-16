import {
  Component,
  computed,
  effect,
  inject,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { polishCalendarDay, shiftCalendarDay } from '@lifehub/domain';
import { DayPlanService } from '../day-plan.service';
import { isPolishEvening } from '../day-plan-calendar';

/** The Wieczorne planowanie wizard (#123). */
const EVENING_PLANNING_PATH = '/day-plan/evening';

/**
 * Invitation to Wieczorne planowanie (prototype #106 variant D): "Ułóż plan
 * na jutro" with the number of Nadrobienie suggestions while tomorrow is not
 * Ułożony, and a quiet "Jutro ułożone" once it is. On the Kokpit the
 * invitation waits for the evening; the day plan screen shows it any time
 * tomorrow is open on the axis.
 */
@Component({
  selector: 'lh-evening-planning-banner',
  imports: [RouterLink],
  templateUrl: './evening-planning-banner.html',
  styleUrl: './evening-planning-banner.scss',
  encapsulation: ViewEncapsulation.None,
})
export class EveningPlanningBanner {
  private readonly api = inject(DayPlanService);

  /** Offer planning at any hour, not only in the evening. */
  readonly anyTime = input(false);
  /** Also confirm "Jutro ułożone" once tomorrow is Ułożony. */
  readonly confirmPlanned = input(true);

  protected readonly eveningPlanningPath = EVENING_PLANNING_PATH;

  private readonly now = new Date();
  protected readonly tomorrow = shiftCalendarDay(
    polishCalendarDay(this.now),
    1,
  );

  private readonly summary = rxResource({
    params: () => this.tomorrow,
    stream: ({ params: day }) => this.api.days(day, day),
  });

  /** `null` until known (loading or failed — then the banner stays hidden). */
  private readonly tomorrowPlanned = computed<boolean | null>(() =>
    this.summary.hasValue()
      ? (this.summary.value()[0]?.planned ?? false)
      : null,
  );

  protected readonly offerPlanning = computed(
    () =>
      this.tomorrowPlanned() === false &&
      (this.anyTime() || isPolishEvening(this.now)),
  );

  protected readonly showPlanned = computed(
    () => this.confirmPlanned() && this.tomorrowPlanned() === true,
  );

  private readonly catchUp = rxResource({
    // `undefined` params keep the resource idle — no request until it is offered.
    params: () => (this.offerPlanning() ? this.tomorrow : undefined),
    stream: ({ params: day }) => this.api.catchUp(day),
  });

  protected readonly catchUpCount = computed(() =>
    this.catchUp.hasValue() ? this.catchUp.value().length : 0,
  );

  constructor() {
    // The banner is only a hint: a failed read hides it, but not silently.
    effect(() => {
      const error = this.summary.error() ?? this.catchUp.error();
      if (error) {
        console.warn(
          '[day-plan] evening planning banner hidden: read failed',
          error,
        );
      }
    });
  }
}
