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
import { GoalsPanel } from './goals-panel';

const GOALS: GoalView[] = [
  makeGoalView({ id: 'goal-1', name: 'Sesje' }),
  makeGoalView({
    id: 'goal-2',
    name: 'Maks trudność',
    sourceKey: 'climbing.maxGrade',
    shape: 'THRESHOLD',
    display: { target: '7a', current: '7a' },
    state: { target: 7, current: 7, achieved: true, pace: null },
  }),
];

describe('GoalsPanel', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GoalsPanel],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  function el(fixture: ComponentFixture<GoalsPanel>, testid: string) {
    return (fixture.nativeElement as HTMLElement).querySelector(
      `[data-testid="${testid}"]`,
    );
  }

  /**
   * The resource request fires inside an effect, so `TestBed.tick()` must run
   * before the request is visible; then respond, settle the value, and tick
   * again to render.
   */
  async function load(
    fixture: ComponentFixture<GoalsPanel>,
    respond: (req: TestRequest) => void,
  ): Promise<void> {
    TestBed.tick();
    respond(httpMock.expectOne('/api/goals'));
    await fixture.whenStable();
    TestBed.tick();
  }

  it('renders a tile per goal, each linking to its details', async () => {
    const fixture = TestBed.createComponent(GoalsPanel);
    await load(fixture, (req) => {
      // The dashboard lets the API default the year to the current one.
      expect(req.request.params.has('year')).toBe(false);
      req.flush(GOALS);
    });

    expect(el(fixture, 'goal-tile-goal-1')).toBeTruthy();
    expect(el(fixture, 'goal-tile-goal-2')).toBeTruthy();
    expect(el(fixture, 'goal-link-goal-1')?.getAttribute('href')).toBe(
      '/goals/goal-1',
    );
    expect(el(fixture, 'goals-empty')).toBeNull();
  });

  it('shows grade labels on a grade goal tile', async () => {
    const fixture = TestBed.createComponent(GoalsPanel);
    await load(fixture, (req) => req.flush(GOALS));

    expect(el(fixture, 'goal-tile-goal-2')?.textContent).toMatch(
      /7a\s*\/\s*7a/,
    );
  });

  it('shows an empty state with a link to create the first goal', async () => {
    const fixture = TestBed.createComponent(GoalsPanel);
    await load(fixture, (req) => req.flush([]));

    expect(el(fixture, 'goals-empty')).toBeTruthy();
    expect(el(fixture, 'goals-add-first')?.getAttribute('href')).toBe(
      '/goals/new',
    );
  });

  it('shows an error state when the request fails', async () => {
    const fixture = TestBed.createComponent(GoalsPanel);
    await load(fixture, (req) =>
      req.flush('boom', { status: 500, statusText: 'Server Error' }),
    );

    expect(el(fixture, 'goals-error')).toBeTruthy();
  });
});
