import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { GradeChartView } from '@lifehub/domain';
import { ChartModule } from 'primeng/chart';
import { ClimbingStats } from './stats';

const VIEW: GradeChartView = {
  scales: [
    { id: 'murall', name: 'Murall' },
    { id: 'font', name: 'Font' },
  ],
  scaleId: 'murall',
  granularity: 'month',
  periods: ['2026-02', '2026-03'],
  series: [
    { rank: 1, label: '1', counts: [3, 0] },
    { rank: 2, label: '2', counts: [1, 4] },
  ],
};

describe('ClimbingStats', () => {
  let httpMock: HttpTestingController;
  let fixture: ComponentFixture<ClimbingStats>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ClimbingStats],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    })
      // jsdom has no canvas — keep `p-chart` as an inert element.
      .overrideComponent(ClimbingStats, {
        remove: { imports: [ChartModule] },
        add: { schemas: [CUSTOM_ELEMENTS_SCHEMA] },
      })
      .compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ClimbingStats);
  });

  afterEach(() => httpMock.verify());

  function el(testid: string): HTMLElement | null {
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
      `[data-testid="${testid}"]`,
    );
  }

  async function respond(
    params: Record<string, string>,
    body: GradeChartView,
  ): Promise<void> {
    TestBed.tick();
    const req = httpMock.expectOne(
      (r) =>
        r.url === '/api/climbing/stats/grades' &&
        Object.entries(params).every(([key, value]) =>
          value ? r.params.get(key) === value : !r.params.has(key),
        ),
    );
    req.flush(body);
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('loads the default scale per month and renders one dataset per grade', async () => {
    await respond({ granularity: 'month', scaleId: '' }, VIEW);

    expect(el('stats-chart')).not.toBeNull();
    const data = (
      fixture.componentInstance as unknown as {
        chartData: () => { labels: string[]; datasets: { label: string }[] };
      }
    ).chartData();
    expect(data.labels).toEqual(['lut 2026', 'mar 2026']);
    expect(data.datasets.map((dataset) => dataset.label)).toEqual(['1', '2']);
  });

  it('refetches when the granularity changes', async () => {
    await respond({ granularity: 'month', scaleId: '' }, VIEW);

    const buttons =
      el('stats-granularity')?.querySelectorAll<HTMLElement>('p-togglebutton');
    buttons?.[2].click();
    await respond(
      { granularity: 'year', scaleId: '' },
      { ...VIEW, granularity: 'year', periods: ['2026'] },
    );

    expect(el('stats-chart')).not.toBeNull();
  });

  it('shows the empty state without graded ascents', async () => {
    await respond(
      { granularity: 'month', scaleId: '' },
      {
        scales: [],
        scaleId: null,
        granularity: 'month',
        periods: [],
        series: [],
      },
    );

    expect(el('stats-empty')).not.toBeNull();
    expect(el('stats-chart')).toBeNull();
  });

  it('offers a retry when loading fails', async () => {
    TestBed.tick();
    httpMock
      .expectOne((r) => r.url === '/api/climbing/stats/grades')
      .flush('boom', { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(el('stats-error')).not.toBeNull();
  });
});
