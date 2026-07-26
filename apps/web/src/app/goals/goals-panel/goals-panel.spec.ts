import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GoalWithState } from '../goals';
import { GoalsPanel } from './goals-panel';

const GOALS: GoalWithState[] = [
  {
    id: 'goal-1',
    name: 'Przejścia 6a',
    state: {
      target: 100,
      current: 40,
      achieved: false,
      pace: { asOf: new Date(), currentToDate: 40, expected: 50, delta: -10 },
    },
  },
  {
    id: 'goal-2',
    name: 'Maks trudność',
    state: { target: 7, current: 7, achieved: true, pace: null },
  },
];

describe('GoalsPanel', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GoalsPanel],
      providers: [provideHttpClient(), provideHttpClientTesting()],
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
   * The httpResource request fires inside an effect, so `TestBed.tick()` must
   * run before the request is visible; then respond, settle the value, and tick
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

  it('renders a tile per goal once loaded', async () => {
    const fixture = TestBed.createComponent(GoalsPanel);
    await load(fixture, (req) => req.flush(GOALS));

    expect(el(fixture, 'goal-tile-goal-1')).toBeTruthy();
    expect(el(fixture, 'goal-tile-goal-2')).toBeTruthy();
    expect(el(fixture, 'goals-empty')).toBeNull();
  });

  it('shows an empty state when there are no goals', async () => {
    const fixture = TestBed.createComponent(GoalsPanel);
    await load(fixture, (req) => req.flush([]));

    expect(el(fixture, 'goals-empty')).toBeTruthy();
  });

  it('shows an error state when the request fails', async () => {
    const fixture = TestBed.createComponent(GoalsPanel);
    await load(fixture, (req) =>
      req.flush('boom', { status: 500, statusText: 'Server Error' }),
    );

    expect(el(fixture, 'goals-error')).toBeTruthy();
  });
});
