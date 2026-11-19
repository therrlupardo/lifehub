import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter, Router } from '@angular/router';
import type { CatchUpSuggestionView, DayPlanView } from '@lifehub/domain';
import type { RoutineDto } from '../../training/training.service';
import { awaitRequest } from '../../goals/goal-details/http-testing';
import { makePlan, makeTask } from '../day-plan.fixture';
import { EveningPlanning } from './evening-planning';

const TODAY = '2026-11-16';
const TOMORROW = '2026-11-17';

const TODAY_PLAN = makePlan({
  tasks: [
    makeTask({ id: 'call', title: 'Zadzwonić do mechanika' }),
    makeTask({ id: 'parcel', title: 'Odebrać paczkę', status: 'done' }),
  ],
});

const SUGGESTIONS: CatchUpSuggestionView[] = [
  {
    taskId: 'call',
    title: 'Zadzwonić do mechanika',
    note: null,
    fromDate: TODAY,
  },
  {
    taskId: 'bill',
    title: 'Zapłacić za prąd',
    note: 'do 20.',
    fromDate: '2026-11-13',
  },
];

const TOMORROW_PLAN = makePlan({
  date: TOMORROW,
  plannedAt: null,
  tasks: [
    makeTask({ id: 'plants', title: 'Podlać kwiaty', recurringTaskId: 'rt1' }),
  ],
});

const ROUTINE: RoutineDto = {
  id: 'r1',
  name: 'Rozciąganie 15 min',
  type: 'stretching',
  items: [
    {
      id: 'i1',
      order: 0,
      sets: 2,
      durationS: 45,
      reps: null,
      restS: 15,
      loadKg: null,
      exercise: {
        id: 'ex1',
        name: 'Kot-krowa',
        description: '',
        bodyParts: [],
        trainingTypes: ['stretching'],
        helpUrl: null,
      },
    },
  ],
};

const STRETCH = makeTask({
  id: 'stretch',
  title: 'Rozciąganie wieczorne',
  ref: {
    kind: 'routine',
    id: 'r1',
    title: 'Rozciąganie 15 min',
    url: '/training/routines/r1',
    done: false,
  },
});

describe('EveningPlanning', () => {
  let httpMock: HttpTestingController;

  beforeEach(() => {
    // Fake only the clock: 16 Nov 2026, 20:00 in Warsaw.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-16T19:00:00Z'));
  });

  afterEach(() => {
    httpMock.verify();
    vi.useRealTimers();
  });

  async function render(
    today: DayPlanView = TODAY_PLAN,
  ): Promise<ComponentFixture<EveningPlanning>> {
    await TestBed.configureTestingModule({
      imports: [EveningPlanning],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: '**', children: [] }]),
        provideNoopAnimations(),
      ],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(EveningPlanning);
    (await awaitRequest(httpMock, `/api/day-plan/days/${TODAY}`)).flush(today);
    await settle(fixture);
    return fixture;
  }

  async function settle(fixture: ComponentFixture<EveningPlanning>) {
    await fixture.whenStable();
    TestBed.tick();
  }

  function byTestId(fixture: ComponentFixture<EveningPlanning>, id: string) {
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
      `[data-testid="${id}"]`,
    );
  }

  function click(fixture: ComponentFixture<EveningPlanning>, id: string) {
    const host = byTestId(fixture, id);
    (host?.querySelector('button') ?? host)?.click();
    TestBed.tick();
  }

  function titles(fixture: ComponentFixture<EveningPlanning>) {
    return Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll(
        '.lh-task-row__title',
      ),
    ).map((title) => title.textContent?.trim());
  }

  async function toCatchUp(
    fixture: ComponentFixture<EveningPlanning>,
    suggestions: CatchUpSuggestionView[] = SUGGESTIONS,
  ) {
    click(fixture, 'evening-next');
    (
      await awaitRequest(httpMock, `/api/day-plan/days/${TOMORROW}/catch-up`)
    ).flush(suggestions);
    await settle(fixture);
  }

  async function toTomorrow(
    fixture: ComponentFixture<EveningPlanning>,
    plan: DayPlanView = TOMORROW_PLAN,
  ) {
    click(fixture, 'evening-next');
    (await awaitRequest(httpMock, `/api/day-plan/days/${TOMORROW}`)).flush(
      plan,
    );
    await settle(fixture);
  }

  it("starts with today's whole list, done ones too, and ticks a Zadanie", async () => {
    const fixture = await render();

    expect(byTestId(fixture, 'evening-step-counter')?.textContent).toContain(
      'krok 1/3',
    );
    expect(titles(fixture)).toEqual([
      'Zadzwonić do mechanika',
      'Odebrać paczkę',
    ]);
    expect(byTestId(fixture, 'evening-back')).toBeNull();
    expect(byTestId(fixture, 'evening-close')?.getAttribute('href')).toBe('/');
    expect(byTestId(fixture, 'evening-skip')).toBeNull();

    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLElement>(
        '[data-testid="task-row-call"] [data-testid="task-check"]',
      )
      ?.click();
    TestBed.tick();
    const patch = httpMock.expectOne('/api/day-plan/tasks/call');
    expect(patch.request.body).toEqual({ status: 'done' });
    patch.flush(makeTask({ id: 'call', status: 'done' }));
  });

  it('offers Nadrobienie as cards and accepts or dismisses each', async () => {
    const fixture = await render();
    await toCatchUp(fixture);

    expect(byTestId(fixture, 'evening-step-counter')?.textContent).toContain(
      'krok 2/3',
    );
    expect(byTestId(fixture, 'evening-suggestion-call')?.textContent).toContain(
      'niezrobione dziś',
    );
    expect(byTestId(fixture, 'evening-suggestion-bill')?.textContent).toContain(
      'pominięte · piątek, 13 listopada',
    );

    byTestId(fixture, 'evening-suggestion-call')
      ?.querySelector<HTMLElement>(
        '[data-testid="evening-suggestion-accept"] button',
      )
      ?.click();
    TestBed.tick();
    const accept = httpMock.expectOne(
      `/api/day-plan/days/${TOMORROW}/catch-up/call/accept`,
    );
    expect(accept.request.method).toBe('POST');
    accept.flush(makeTask({ id: 'copy', copiedFromId: 'call' }));
    await settle(fixture);
    expect(byTestId(fixture, 'evening-suggestion-call')).toBeNull();

    byTestId(fixture, 'evening-suggestion-bill')
      ?.querySelector<HTMLElement>(
        '[data-testid="evening-suggestion-dismiss"] button',
      )
      ?.click();
    TestBed.tick();
    httpMock
      .expectOne(`/api/day-plan/days/${TOMORROW}/catch-up/bill/dismiss`)
      .flush(null);
    await settle(fixture);

    expect(byTestId(fixture, 'evening-catch-up-empty')?.textContent).toContain(
      'Nic do nadrobienia',
    );
    expect(byTestId(fixture, 'evening-skip')).toBeNull();
  });

  it('Pomiń dismisses every suggestion and moves on to Jutro', async () => {
    const fixture = await render();
    await toCatchUp(fixture);

    click(fixture, 'evening-skip');
    const dismissals = httpMock.match((request) =>
      request.url.endsWith('/dismiss'),
    );
    expect(dismissals.map((request) => request.request.url)).toEqual([
      `/api/day-plan/days/${TOMORROW}/catch-up/call/dismiss`,
      `/api/day-plan/days/${TOMORROW}/catch-up/bill/dismiss`,
    ]);
    dismissals.forEach((request) => request.flush(null));
    (await awaitRequest(httpMock, `/api/day-plan/days/${TOMORROW}`)).flush(
      TOMORROW_PLAN,
    );
    await settle(fixture);

    expect(byTestId(fixture, 'evening-step-tomorrow')).not.toBeNull();
  });

  it('lists tomorrow without skip buttons, adds a one-off and approves the plan', async () => {
    const fixture = await render();
    await toCatchUp(fixture, []);
    await toTomorrow(fixture);

    expect(titles(fixture)).toEqual(['Podlać kwiaty']);
    expect(byTestId(fixture, 'task-row-skip')).toBeNull();
    expect(byTestId(fixture, 'evening-next')).toBeNull();
    expect(byTestId(fixture, 'evening-tomorrow-planned')).toBeNull();

    const input = byTestId(fixture, 'evening-add-title') as HTMLInputElement;
    input.value = 'Kupić chleb';
    input.dispatchEvent(new Event('input'));
    TestBed.tick();
    byTestId(fixture, 'evening-add')?.dispatchEvent(new Event('submit'));
    TestBed.tick();
    const create = httpMock.expectOne(`/api/day-plan/days/${TOMORROW}/tasks`);
    expect(create.request.body).toEqual({ title: 'Kupić chleb' });
    create.flush(makeTask({ id: 'bread', title: 'Kupić chleb' }));
    await settle(fixture);
    expect(titles(fixture)).toEqual(['Podlać kwiaty', 'Kupić chleb']);

    click(fixture, 'evening-approve');
    httpMock
      .expectOne(`/api/day-plan/days/${TOMORROW}/approve`)
      .flush({ ...TOMORROW_PLAN, plannedAt: '2026-11-16T19:05:00.000Z' });
    await settle(fixture);

    expect(TestBed.inject(Router).url).toBe(`/day-plan/${TOMORROW}`);
  });

  it('keeps working on an already Ułożony tomorrow and goes back a step', async () => {
    const fixture = await render();
    await toCatchUp(fixture, []);
    await toTomorrow(fixture, {
      ...TOMORROW_PLAN,
      plannedAt: '2026-11-16T18:00:00.000Z',
    });

    expect(byTestId(fixture, 'evening-tomorrow-planned')).not.toBeNull();
    expect(byTestId(fixture, 'evening-approve')).not.toBeNull();

    click(fixture, 'evening-back');
    (
      await awaitRequest(httpMock, `/api/day-plan/days/${TOMORROW}/catch-up`)
    ).flush([]);
    await settle(fixture);
    expect(byTestId(fixture, 'evening-step-catch-up')).not.toBeNull();
  });

  it('shows the API failure of approving and stays on the step', async () => {
    const fixture = await render();
    await toCatchUp(fixture, []);
    await toTomorrow(fixture);

    click(fixture, 'evening-approve');
    httpMock
      .expectOne(`/api/day-plan/days/${TOMORROW}/approve`)
      .flush(null, { status: 500, statusText: 'Server Error' });
    await settle(fixture);

    expect(byTestId(fixture, 'evening-approve-error')).not.toBeNull();
    expect(byTestId(fixture, 'evening-step-tomorrow')).not.toBeNull();
  });

  it('offers a retry when a step fails to load', async () => {
    const fixture = await render();
    click(fixture, 'evening-next');
    (
      await awaitRequest(httpMock, `/api/day-plan/days/${TOMORROW}/catch-up`)
    ).flush(null, { status: 500, statusText: 'Server Error' });
    await settle(fixture);

    expect(byTestId(fixture, 'evening-catch-up-error')).not.toBeNull();
  });

  it("previews an Odwołanie's routine read-only instead of linking to it", async () => {
    const fixture = await render(makePlan({ tasks: [STRETCH] }));

    const row = byTestId(fixture, 'task-row-stretch');
    expect(row?.querySelector('[data-testid="task-row-ref-open"]')).toBeNull();
    expect(row?.querySelector('a[href^="/training"]')).toBeNull();
    row
      ?.querySelector<HTMLElement>(
        '[data-testid="task-row-ref-preview"] button',
      )
      ?.click();
    TestBed.tick();
    httpMock.expectOne('/api/training/routines/r1').flush(ROUTINE);
    await settle(fixture);

    const preview = document.body.querySelector<HTMLElement>(
      '[data-testid="routine-preview"]',
    );
    expect(
      document.body.querySelector('.p-dialog-title')?.textContent,
    ).toContain('Rozciąganie 15 min');
    expect(
      preview?.querySelector('[data-testid="routine-preview-summary"]')
        ?.textContent,
    ).toContain('Rozciąganie, 1 ćwiczenie');
    expect(
      preview?.querySelector('[data-testid="routine-preview-items"]')
        ?.textContent,
    ).toContain('Kot-krowa');
    expect(preview?.querySelector('button, a')).toBeNull();
    expect(TestBed.inject(Router).url).toBe('/');
  });

  it('previews the routine on tomorrow too', async () => {
    const fixture = await render();
    await toCatchUp(fixture, []);
    await toTomorrow(fixture, makePlan({ date: TOMORROW, tasks: [STRETCH] }));

    expect(byTestId(fixture, 'task-row-ref-open')).toBeNull();
    click(fixture, 'task-row-ref-preview');
    httpMock.expectOne('/api/training/routines/r1').flush(ROUTINE);
    await settle(fixture);

    expect(
      document.body.querySelector('[data-testid="routine-preview-items"]'),
    ).not.toBeNull();
  });
});
