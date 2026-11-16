import {
  afterRenderEffect,
  Component,
  computed,
  ElementRef,
  input,
  output,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { DaySummaryView } from '@lifehub/domain';
import {
  dayAxisCaption,
  dayHeadingLabel,
  dayOfMonth,
} from '../day-plan-calendar';

/** What a day shows under its number. */
type DayMarker = 'all-done' | 'planned' | 'unplanned' | 'none';

interface AxisDay {
  date: string;
  caption: string;
  dayOfMonth: number;
  marker: DayMarker;
  /** Accessible name, e.g. "poniedziałek, 16 listopada, Ułożony, 2 z 6 zrobione". */
  label: string;
}

/**
 * The day axis of the Plan dnia screen (prototype #106 variant D): a
 * horizontally scrolling strip of days, each a link to `/day-plan/:date`.
 * Under the number a dot tells Ułożony (accent) from not Ułożony (muted); a
 * day with every Zadanie done gets a green check instead. The arrows at both
 * ends ask the parent for an earlier or a later stretch of days.
 */
@Component({
  selector: 'lh-day-axis',
  imports: [RouterLink],
  templateUrl: './day-axis.html',
  styleUrl: './day-axis.scss',
  encapsulation: ViewEncapsulation.None,
})
export class DayAxis {
  /** One summary per day of the visible stretch, oldest first. */
  readonly days = input.required<readonly DaySummaryView[]>();
  readonly selected = input.required<string>();
  readonly today = input.required<string>();

  readonly earlier = output<void>();
  readonly later = output<void>();

  private readonly strip = viewChild<ElementRef<HTMLElement>>('strip');

  protected readonly axisDays = computed<AxisDay[]>(() =>
    this.days().map((summary) => this.toAxisDay(summary)),
  );

  constructor() {
    // Keep the selected day centred whenever it, or the stretch, changes —
    // scrolling the strip only, never the page.
    afterRenderEffect(() => {
      const selected = this.selected();
      this.days();
      const strip = this.strip()?.nativeElement;
      const item = strip?.querySelector<HTMLElement>(
        `[data-date="${selected}"]`,
      );
      if (!strip || !item) return;
      strip.scrollLeft =
        item.offsetLeft - (strip.clientWidth - item.offsetWidth) / 2;
    });
  }

  private toAxisDay(summary: DaySummaryView): AxisDay {
    const marker = this.markerOf(summary);
    const state = [
      summary.planned ? 'Ułożony' : null,
      summary.taskCount > 0
        ? `${summary.doneCount} z ${summary.taskCount} zrobione`
        : null,
    ].filter((part) => part !== null);
    return {
      date: summary.date,
      caption: dayAxisCaption(summary.date, this.today()),
      dayOfMonth: dayOfMonth(summary.date),
      marker,
      label: [dayHeadingLabel(summary.date), ...state].join(', '),
    };
  }

  private markerOf(summary: DaySummaryView): DayMarker {
    if (summary.taskCount > 0 && summary.doneCount === summary.taskCount) {
      return 'all-done';
    }
    if (summary.planned) return 'planned';
    // A past day nobody planned stays blank; open days still can be planned.
    return summary.exists || summary.date >= this.today()
      ? 'unplanned'
      : 'none';
  }
}
