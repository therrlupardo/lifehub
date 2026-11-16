import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { awaitRequest } from '../../goals/goal-details/http-testing';
import { makePlan, makeTask } from '../day-plan.fixture';
import { DayPlanTile } from './day-plan-tile';

const TODAY_URL = '/api/day-plan/days/2026-11-16';

describe('DayPlanTile', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    // Fake only the clock: 16 Nov 2026, 12:00 in Warsaw.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-16T11:00:00Z'));
    await TestBed.configureTestingModule({
      imports: [DayPlanTile],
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

  function query(fixture: ComponentFixture<DayPlanTile>, testid: string) {
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
      `[data-testid="${testid}"]`,
    );
  }

  function queryAll(fixture: ComponentFixture<DayPlanTile>, testid: string) {
    return Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(
        `[data-testid="${testid}"]`,
      ),
    );
  }

  async function settle(fixture: ComponentFixture<DayPlanTile>) {
    await fixture.whenStable();
    TestBed.tick();
  }

  async function render(
    respond: (request: TestRequest) => void,
  ): Promise<ComponentFixture<DayPlanTile>> {
    const fixture = TestBed.createComponent(DayPlanTile);
    respond(await awaitRequest(httpMock, TODAY_URL));
    await settle(fixture);
    return fixture;
  }

  it("shows today's progress and the first four Zadania to do", async () => {
    const tasks = [
      makeTask({ id: 'done', title: 'Odebrać paczkę', status: 'done' }),
      makeTask({ id: 'skipped', title: 'Prąd', status: 'skipped' }),
      ...['A', 'B', 'C', 'D', 'E'].map((title) =>
        makeTask({ id: title, title }),
      ),
    ];
    const fixture = await render((request) =>
      request.flush(makePlan({ tasks })),
    );

    expect(query(fixture, 'day-plan-tile-count')?.textContent?.trim()).toBe(
      '1/7',
    );
    expect(
      queryAll(fixture, 'day-plan-tile-task').map((row) =>
        row.textContent?.trim(),
      ),
    ).toEqual(['A', 'B', 'C', 'D']);
    expect(query(fixture, 'day-plan-tile-more')?.textContent?.trim()).toBe(
      '+1 więcej',
    );
    expect(query(fixture, 'day-plan-tile-open')?.getAttribute('href')).toBe(
      '/day-plan',
    );
  });

  it('ticks a Zadanie in place', async () => {
    const fixture = await render((request) =>
      request.flush(
        makePlan({ tasks: [makeTask({ id: 't1' }), makeTask({ id: 't2' })] }),
      ),
    );

    query(fixture, 'task-check')?.click();
    TestBed.tick();
    const patch = httpMock.expectOne('/api/day-plan/tasks/t1');
    expect(patch.request.method).toBe('PATCH');
    expect(patch.request.body).toEqual({ status: 'done' });
    patch.flush(makeTask({ id: 't1', status: 'done' }));
    await settle(fixture);

    expect(query(fixture, 'day-plan-tile-count')?.textContent?.trim()).toBe(
      '1/2',
    );
    expect(queryAll(fixture, 'day-plan-tile-task')).toHaveLength(1);
  });

  it('says when everything is done', async () => {
    const fixture = await render((request) =>
      request.flush(makePlan({ tasks: [makeTask({ status: 'done' })] })),
    );

    expect(query(fixture, 'day-plan-tile-all-done')?.textContent).toContain(
      'Wszystko na dziś zrobione',
    );
  });

  it('invites to add a Zadanie on an empty day', async () => {
    const fixture = await render((request) =>
      request.flush(makePlan({ exists: false, plannedAt: null })),
    );

    expect(query(fixture, 'day-plan-tile-empty')?.textContent).toContain(
      'Na dziś nic nie zaplanowano',
    );
    expect(query(fixture, 'day-plan-tile-count')).toBeNull();
  });

  it('shows an error state when the plan fails to load', async () => {
    const fixture = await render((request) =>
      request.flush('boom', { status: 500, statusText: 'Server Error' }),
    );

    expect(query(fixture, 'day-plan-tile-error')?.textContent).toContain(
      'Nie udało się wczytać planu dnia',
    );
  });
});
