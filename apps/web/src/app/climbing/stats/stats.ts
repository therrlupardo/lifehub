import { DOCUMENT } from '@angular/common';
import {
  Component,
  computed,
  inject,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import type { ChartGranularity, GradeChartView } from '@lifehub/domain';
import type { ChartData, ChartOptions } from 'chart.js';
import { ButtonModule } from 'primeng/button';
import { ChartModule } from 'primeng/chart';
import { SelectModule } from 'primeng/select';
import { SelectButtonModule } from 'primeng/selectbutton';
import { ThemeService } from '../../layout/theme.service';
import { BackLink } from '../../shared/back-link/back-link';
import { Icon } from '../../shared/icon/icon';
import { ClimbingService } from '../climbing.service';
import { gradePalette } from './grade-palette';

const MONTH_FORMAT = new Intl.DateTimeFormat('pl-PL', {
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

/**
 * "Wykresy wspinania" (#51): ascents per grade per period as stacked bars, one
 * scale at a time (ascents on different scales are not comparable). The scale
 * picker lists only scales with graded ascents and starts on the API's default;
 * "Specjalne" and competition tops have no grade and are not charted.
 */
@Component({
  selector: 'lh-climbing-stats',
  imports: [
    FormsModule,
    RouterLink,
    ButtonModule,
    ChartModule,
    SelectModule,
    SelectButtonModule,
    BackLink,
    Icon,
  ],
  templateUrl: './stats.html',
  styleUrl: './stats.scss',
  encapsulation: ViewEncapsulation.None,
})
export class ClimbingStats {
  private readonly climbing = inject(ClimbingService);
  private readonly document = inject(DOCUMENT);
  private readonly theme = inject(ThemeService);

  // region controls
  protected readonly granularityOptions: {
    label: string;
    value: ChartGranularity;
  }[] = [
    { label: 'Miesiąc', value: 'month' },
    { label: 'Kwartał', value: 'quarter' },
    { label: 'Rok', value: 'year' },
  ];

  protected readonly granularity = signal<ChartGranularity>('month');
  /** The picked scale; null lets the API choose the default one. */
  protected readonly scaleId = signal<string | null>(null);
  // endregion

  // region data
  protected readonly chart = rxResource<
    GradeChartView,
    { granularity: ChartGranularity; scaleId: string | null }
  >({
    params: () => ({
      granularity: this.granularity(),
      scaleId: this.scaleId(),
    }),
    stream: ({ params }) =>
      this.climbing.gradeChart(params.granularity, params.scaleId),
  });

  /** The view of the last successful load — kept while a reload is in flight. */
  protected readonly view = computed(() =>
    this.chart.hasValue() ? this.chart.value() : null,
  );

  protected readonly chartData = computed<ChartData<'bar'> | null>(() => {
    const view = this.view();
    if (!view?.series.length) return null;
    // Read so the grade colours follow a light/dark toggle.
    this.theme.isDark();
    const style = this.rootStyle();
    const colors = gradePalette(view.series.length, style);
    const surface = style.getPropertyValue('--p-content-background').trim();
    return {
      labels: view.periods.map((period) => this.periodLabel(period)),
      datasets: view.series.map((series, i) => ({
        label: series.label,
        data: series.counts,
        backgroundColor: colors[i],
        // A 2px surface-coloured gap between stacked segments.
        borderColor: surface,
        borderWidth: { top: 2 },
        borderSkipped: 'start' as const,
        borderRadius: 2,
        // A short history (a handful of periods) would otherwise draw slabs.
        maxBarThickness: 48,
      })),
    };
  });

  protected readonly chartOptions = computed<ChartOptions<'bar'>>(() => {
    // Read so the axis colours follow a light/dark toggle.
    this.theme.isDark();
    const style = this.rootStyle();
    const textColor = style.getPropertyValue('--p-text-muted-color').trim();
    const gridColor = style.getPropertyValue('--p-content-border-color').trim();
    return {
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          position: 'bottom',
          labels: { color: textColor, boxWidth: 12 },
        },
      },
      scales: {
        x: {
          stacked: true,
          ticks: { color: textColor },
          grid: { display: false },
        },
        y: {
          stacked: true,
          beginAtZero: true,
          ticks: { color: textColor, precision: 0 },
          grid: { color: gridColor },
        },
      },
    };
  });
  // endregion

  private rootStyle(): CSSStyleDeclaration {
    return getComputedStyle(this.document.documentElement);
  }

  /** `2026-03` → "mar 2026", `2026-Q1` → "Q1 2026", `2026` → "2026". */
  private periodLabel(period: string): string {
    const [year, part] = period.split('-');
    if (!part) return year;
    if (part.startsWith('Q')) return `${part} ${year}`;
    return MONTH_FORMAT.format(
      new Date(Date.UTC(Number(year), Number(part) - 1, 1)),
    );
  }
}
