import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { GoalView } from '@lifehub/domain';
import { makeGoalView } from '../goal-view.fixture';
import { GoalList } from './goal-list';

const GOALS: GoalView[] = [
  makeGoalView({ id: 'sessions', name: 'Sesje' }),
  makeGoalView({
    id: 'grade',
    name: 'Maks trudność',
    sourceKey: 'climbing.maxGrade',
    shape: 'THRESHOLD',
    display: { target: '7a', current: '6b+' },
    state: { target: 12, current: 11, achieved: false, pace: null },
  }),
];

describe('GoalList', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    // Fake only the clock so "now" (and so the current year) is fixed.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-05T12:00:00Z'));
    await TestBed.configureTestingModule({
      imports: [GoalList],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    vi.useRealTimers();
  });

  function el(fixture: ComponentFixture<GoalList>, testid: string) {
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
      `[data-testid="${testid}"]`,
    );
  }

  function click(fixture: ComponentFixture<GoalList>, testid: string): void {
    const host = el(fixture, testid);
    (host?.querySelector('button') ?? host)?.click();
    TestBed.tick();
  }

  /** Answers the goals request for `year`, then settles and renders. */
  async function respond(
    fixture: ComponentFixture<GoalList>,
    year: number,
    answer: (req: TestRequest) => void,
  ): Promise<void> {
    TestBed.tick();
    answer(
      httpMock.expectOne(
        (req) =>
          req.url === '/api/goals' && req.params.get('year') === String(year),
      ),
    );
    await fixture.whenStable();
    TestBed.tick();
  }

  it('loads the current year and renders a row per goal', async () => {
    const fixture = TestBed.createComponent(GoalList);
    await respond(fixture, 2026, (req) => req.flush(GOALS));

    expect(el(fixture, 'year-label')?.textContent?.trim()).toBe('2026');
    const row = el(fixture, 'goal-row-sessions');
    expect(row?.getAttribute('href')).toBe('/goals/sessions');
    expect(row?.textContent).toContain('Sesje wspinaczkowe');
    expect(el(fixture, 'goal-progress-sessions')?.textContent).toBe('40 / 100');
    // Grade goals print grade labels, not ranks.
    expect(el(fixture, 'goal-progress-grade')?.textContent).toBe('6b+ / 7a');
    expect(el(fixture, 'goal-row-grade')?.textContent).toContain(
      'Najtrudniejszy stopień',
    );
    expect(el(fixture, 'goal-add')).toBeTruthy();
  });

  it('shows the grace-window and frozen badges and the achieved mark', async () => {
    const fixture = TestBed.createComponent(GoalList);
    await respond(fixture, 2026, (req) =>
      req.flush([
        makeGoalView({ id: 'grace', year: 2025, editability: 'GRACE' }),
        makeGoalView({
          id: 'frozen',
          year: 2024,
          editability: 'FROZEN',
          state: { target: 10, current: 12, achieved: true, pace: null },
        }),
      ]),
    );

    expect(el(fixture, 'goal-status-grace')?.textContent).toContain(
      'Okno uzupełnień do 31.01.2026',
    );
    expect(el(fixture, 'goal-status-frozen')?.textContent).toContain(
      'Zamrożony',
    );
    expect(el(fixture, 'goal-achieved-frozen')).toBeTruthy();
    expect(el(fixture, 'goal-achieved-grace')).toBeNull();
  });

  it('switches years, capped at the next year', async () => {
    const fixture = TestBed.createComponent(GoalList);
    await respond(fixture, 2026, (req) => req.flush(GOALS));

    click(fixture, 'year-next');
    await respond(fixture, 2027, (req) => req.flush([]));
    expect(el(fixture, 'year-label')?.textContent?.trim()).toBe('2027');
    expect(el(fixture, 'goals-empty')?.textContent).toContain('2027');
    expect(el(fixture, 'goal-add')).toBeTruthy();
    expect(el(fixture, 'year-next')?.querySelector('button')?.disabled).toBe(
      true,
    );

    click(fixture, 'year-next'); // capped: no new request
    httpMock.expectNone('/api/goals');

    click(fixture, 'year-previous');
    await respond(fixture, 2026, (req) => req.flush(GOALS));
    click(fixture, 'year-previous');
    await respond(fixture, 2025, (req) => req.flush([]));
    // A past year can no longer get new goals.
    expect(el(fixture, 'goal-add')).toBeNull();
  });

  it('shows an error state with a retry', async () => {
    const fixture = TestBed.createComponent(GoalList);
    await respond(fixture, 2026, (req) =>
      req.flush('boom', { status: 500, statusText: 'Server Error' }),
    );

    expect(el(fixture, 'goals-error')).toBeTruthy();
    click(fixture, 'goals-retry');
    await respond(fixture, 2026, (req) => req.flush(GOALS));
    expect(el(fixture, 'goals-error')).toBeNull();
    expect(el(fixture, 'goal-row-sessions')).toBeTruthy();
  });

  it('shows a loading state until the goals arrive', async () => {
    const fixture = TestBed.createComponent(GoalList);
    TestBed.tick();
    expect(el(fixture, 'goals-loading')).toBeTruthy();
    httpMock.expectOne((req) => req.url === '/api/goals').flush([]);
  });
});
