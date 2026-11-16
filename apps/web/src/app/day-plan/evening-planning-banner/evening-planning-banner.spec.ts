import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { CatchUpSuggestionView } from '@lifehub/domain';
import { awaitRequest } from '../../goals/goal-details/http-testing';
import { makeSummary } from '../day-plan.fixture';
import { EveningPlanningBanner } from './evening-planning-banner';

const TOMORROW = '2026-11-17';
const SUGGESTION: CatchUpSuggestionView = {
  taskId: 't9',
  title: 'Umyć auto',
  note: null,
  fromDate: '2026-11-13',
};

describe('EveningPlanningBanner', () => {
  let httpMock: HttpTestingController;

  async function render(
    utcMoment: string,
    planned: boolean,
    inputs: { anyTime?: boolean; confirmPlanned?: boolean } = {},
  ): Promise<ComponentFixture<EveningPlanningBanner>> {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(utcMoment));
    await TestBed.configureTestingModule({
      imports: [EveningPlanningBanner],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(EveningPlanningBanner);
    for (const [name, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(name, value);
    }
    const summary = await awaitRequest(
      httpMock,
      (request) =>
        request.url === '/api/day-plan/days' &&
        request.params.get('from') === TOMORROW &&
        request.params.get('to') === TOMORROW,
    );
    summary.flush([makeSummary({ date: TOMORROW, planned, exists: planned })]);
    return fixture;
  }

  afterEach(() => {
    vi.useRealTimers();
    httpMock.verify();
  });

  /** Waits for every pending read to be answered, then renders. */
  async function settle(fixture: ComponentFixture<EveningPlanningBanner>) {
    await fixture.whenStable();
    TestBed.tick();
  }

  function query(
    fixture: ComponentFixture<EveningPlanningBanner>,
    testid: string,
  ) {
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
      `[data-testid="${testid}"]`,
    );
  }

  it('invites to plan an unplanned tomorrow in the evening, with the catch-up count', async () => {
    // 20:30 in Warsaw.
    const fixture = await render('2026-11-16T19:30:00Z', false);
    (
      await awaitRequest(httpMock, `/api/day-plan/days/${TOMORROW}/catch-up`)
    ).flush([SUGGESTION, { ...SUGGESTION, taskId: 't10' }]);
    await settle(fixture);

    const banner = query(fixture, 'evening-banner-plan');
    expect(banner?.textContent).toContain('Ułóż plan na jutro');
    expect(banner?.getAttribute('href')).toBe('/day-plan/evening');
    expect(query(fixture, 'evening-banner-catch-up')?.textContent).toContain(
      '2 do nadrobienia',
    );
  });

  it('stays quiet before the evening', async () => {
    // 12:00 in Warsaw — no catch-up read either.
    const fixture = await render('2026-11-16T11:00:00Z', false);
    await settle(fixture);

    expect(query(fixture, 'evening-banner-plan')).toBeNull();
    expect(query(fixture, 'evening-banner-planned')).toBeNull();
  });

  it('offers planning at any hour when asked to', async () => {
    const fixture = await render('2026-11-16T11:00:00Z', false, {
      anyTime: true,
    });
    (
      await awaitRequest(httpMock, `/api/day-plan/days/${TOMORROW}/catch-up`)
    ).flush([]);
    await settle(fixture);

    expect(query(fixture, 'evening-banner-plan')).not.toBeNull();
    expect(query(fixture, 'evening-banner-catch-up')).toBeNull();
  });

  it('confirms a Ułożony tomorrow, unless told not to', async () => {
    const fixture = await render('2026-11-16T19:30:00Z', true);
    await settle(fixture);

    expect(query(fixture, 'evening-banner-plan')).toBeNull();
    expect(query(fixture, 'evening-banner-planned')?.getAttribute('href')).toBe(
      `/day-plan/${TOMORROW}`,
    );

    fixture.componentRef.setInput('confirmPlanned', false);
    TestBed.tick();
    expect(query(fixture, 'evening-banner-planned')).toBeNull();
  });
});
