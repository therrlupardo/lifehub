import { polishCalendarDate } from '../polish-calendar';

// Grade progression chart (#51): ascents per grade, bucketed into calendar
// periods (Polish time), one scale at a time — ascents on different scales are
// not comparable. Shared by the API (bucketing) and the web app (wire types).

/** Width of one chart period. */
export type ChartGranularity = 'month' | 'quarter' | 'year';

export const CHART_GRANULARITIES: readonly ChartGranularity[] = [
  'month',
  'quarter',
  'year',
];

/** Narrows an untrusted string (e.g. a query param) to a granularity. */
export function isChartGranularity(value: string): value is ChartGranularity {
  return (CHART_GRANULARITIES as readonly string[]).includes(value);
}

/** Ascents at one grade on one session — the raw input to bucketing. */
export interface GradeAscent {
  date: Date;
  rank: number;
  count: number;
}

/** One rung of the charted scale. */
export interface ChartGrade {
  rank: number;
  label: string;
}

/** Ascent counts of one grade, aligned index-for-index with `periods`. */
export interface GradeChartSeries {
  rank: number;
  label: string;
  counts: number[];
}

/**
 * Periods from the first to the last ascent (gaps included as zeros) and one
 * series per grade that has any ascents, rank ascending. Period keys are
 * `2026-03` (month), `2026-Q1` (quarter) or `2026` (year).
 */
export interface GradeChart {
  periods: string[];
  series: GradeChartSeries[];
}

/** A scale offered in the chart's picker. */
export interface GradeChartScale {
  id: string;
  name: string;
}

/** Wire contract of `GET /api/climbing/stats/grades`. */
export interface GradeChartView extends GradeChart {
  /** Scales that have graded ascents; the picker's options. */
  scales: GradeChartScale[];
  /** The charted scale — the requested one or the default; null without data. */
  scaleId: string | null;
  granularity: ChartGranularity;
}

/** Buckets graded ascents into periods of `granularity`, one series per grade. */
export function buildGradeChart(
  ascents: GradeAscent[],
  grades: ChartGrade[],
  granularity: ChartGranularity,
): GradeChart {
  const counted = ascents.filter((ascent) => ascent.count > 0);
  if (counted.length === 0) return { periods: [], series: [] };

  const indexed = counted.map((ascent) => ({
    ...ascent,
    period: periodIndex(ascent.date, granularity),
  }));
  const first = Math.min(...indexed.map((ascent) => ascent.period));
  const last = Math.max(...indexed.map((ascent) => ascent.period));
  const periods = Array.from({ length: last - first + 1 }, (_, offset) =>
    periodKey(first + offset, granularity),
  );

  const countsByRank = new Map<number, number[]>();
  for (const ascent of indexed) {
    let counts = countsByRank.get(ascent.rank);
    if (!counts) {
      counts = new Array<number>(periods.length).fill(0);
      countsByRank.set(ascent.rank, counts);
    }
    counts[ascent.period - first] += ascent.count;
  }

  const series = [...grades]
    .sort((a, b) => a.rank - b.rank)
    .flatMap((grade) => {
      const counts = countsByRank.get(grade.rank);
      return counts ? [{ rank: grade.rank, label: grade.label, counts }] : [];
    });
  return { periods, series };
}

/** Sequential number of the period containing `moment` (consecutive periods differ by 1). */
function periodIndex(moment: Date, granularity: ChartGranularity): number {
  const { year, month } = polishCalendarDate(moment);
  switch (granularity) {
    case 'month':
      return year * 12 + (month - 1);
    case 'quarter':
      return year * 4 + Math.floor((month - 1) / 3);
    case 'year':
      return year;
  }
}

/** The period key for a `periodIndex` value. */
function periodKey(index: number, granularity: ChartGranularity): string {
  switch (granularity) {
    case 'month':
      return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
    case 'quarter':
      return `${Math.floor(index / 4)}-Q${(index % 4) + 1}`;
    case 'year':
      return String(index);
  }
}
