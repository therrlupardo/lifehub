import { buildGradeChart, type ChartGrade } from './grade-chart';

const GRADES: ChartGrade[] = [
  { rank: 3, label: '3' },
  { rank: 1, label: '1' },
  { rank: 2, label: '2' },
];

describe('buildGradeChart', () => {
  it('is empty without ascents', () => {
    expect(buildGradeChart([], GRADES, 'month')).toEqual({
      periods: [],
      series: [],
    });
  });

  it('spans first to last month, filling gaps with zeros', () => {
    const chart = buildGradeChart(
      [
        { date: new Date('2026-01-10T18:00:00Z'), rank: 1, count: 4 },
        { date: new Date('2026-03-05T18:00:00Z'), rank: 1, count: 2 },
        { date: new Date('2026-03-20T18:00:00Z'), rank: 1, count: 1 },
      ],
      GRADES,
      'month',
    );
    expect(chart.periods).toEqual(['2026-01', '2026-02', '2026-03']);
    expect(chart.series).toEqual([{ rank: 1, label: '1', counts: [4, 0, 3] }]);
  });

  it('keeps only grades with ascents, rank ascending', () => {
    const chart = buildGradeChart(
      [
        { date: new Date('2026-05-01T12:00:00Z'), rank: 3, count: 1 },
        { date: new Date('2026-05-01T12:00:00Z'), rank: 1, count: 5 },
        { date: new Date('2026-05-01T12:00:00Z'), rank: 2, count: 0 },
      ],
      GRADES,
      'month',
    );
    expect(chart.series.map((series) => series.label)).toEqual(['1', '3']);
  });

  it('buckets by Polish time, not UTC', () => {
    // 23:30 UTC on 31.03 is already 1 April (01:30) in Warsaw.
    const chart = buildGradeChart(
      [{ date: new Date('2026-03-31T23:30:00Z'), rank: 1, count: 1 }],
      GRADES,
      'month',
    );
    expect(chart.periods).toEqual(['2026-04']);
  });

  it('buckets quarters across a year boundary', () => {
    const chart = buildGradeChart(
      [
        { date: new Date('2025-11-15T12:00:00Z'), rank: 2, count: 3 },
        { date: new Date('2026-04-15T12:00:00Z'), rank: 2, count: 1 },
      ],
      GRADES,
      'quarter',
    );
    expect(chart.periods).toEqual(['2025-Q4', '2026-Q1', '2026-Q2']);
    expect(chart.series[0].counts).toEqual([3, 0, 1]);
  });

  it('buckets years', () => {
    const chart = buildGradeChart(
      [
        { date: new Date('2023-06-01T12:00:00Z'), rank: 1, count: 2 },
        { date: new Date('2025-06-01T12:00:00Z'), rank: 1, count: 7 },
      ],
      GRADES,
      'year',
    );
    expect(chart.periods).toEqual(['2023', '2024', '2025']);
    expect(chart.series[0].counts).toEqual([2, 0, 7]);
  });
});
