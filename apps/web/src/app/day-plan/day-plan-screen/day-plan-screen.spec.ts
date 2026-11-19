import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import {
  ActivatedRoute,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import type { DayPlanView } from '@lifehub/domain';
import { ConfirmationService, type Confirmation } from 'primeng/api';
import { BehaviorSubject, map } from 'rxjs';
import { awaitRequest } from '../../goals/goal-details/http-testing';
import { makePlan, makeSummary, makeTask } from '../day-plan.fixture';
import { DayPlanScreen } from './day-plan-screen';

const TODAY = '2026-11-16';

const TODAY_PLAN = makePlan({
  tasks: [
    makeTask({ id: 'call', title: 'Zadzwonić do mechanika' }),
    makeTask({
      id: 'plants',
      title: 'Podlać kwiaty',
      recurringTaskId: 'rt1',
    }),
    makeTask({ id: 'parcel', title: 'Odebrać paczkę', status: 'done' }),
    makeTask({
      id: 'bill',
      title: 'Zapłacić za prąd',
      status: 'skipped',
      copiedFromId: 'old',
    }),
  ],
});

describe('DayPlanScreen', () => {
  let httpMock: HttpTestingController;
  let params: BehaviorSubject<Record<string, string>>;

  beforeEach(() => {
    // Fake only the clock: 16 Nov 2026, 12:00 in Warsaw.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-16T11:00:00Z'));
  });

  afterEach(() => {
    httpMock.verify();
    vi.useRealTimers();
  });

  async function render(
    date: string | null,
    plan: DayPlanView,
  ): Promise<ComponentFixture<DayPlanScreen>> {
    params = new BehaviorSubject<Record<string, string>>(date ? { date } : {});
    await TestBed.configureTestingModule({
      imports: [DayPlanScreen],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideNoopAnimations(),
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: params.pipe(map(convertToParamMap)),
            snapshot: { paramMap: convertToParamMap(params.value) },
          },
        },
      ],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(DayPlanScreen);
    (await awaitRequest(httpMock, `/api/day-plan/days/${plan.date}`)).flush(
      plan,
    );
    (
      await awaitRequest(
        httpMock,
        (request) => request.url === '/api/day-plan/days',
      )
    ).flush([
      makeSummary({
        date: '2026-11-14',
        exists: true,
        planned: true,
        taskCount: 2,
        doneCount: 2,
      }),
      makeSummary({ date: '2026-11-15', exists: true, taskCount: 1 }),
    ]);
    // The Plan dnia reminders in the settings (#126).
    (
      await awaitRequest(httpMock, '/api/notifications/defaults/day-plan')
    ).flush(null);
    (await awaitRequest(httpMock, '/api/notifications/rules')).flush([
      {
        id: 'morning-1',
        kind: 'morning-review',
        rhythm: { type: 'daily' },
        time: '07:00',
        enabled: true,
      },
    ]);
    await settle(fixture);
    return fixture;
  }

  async function settle(fixture: ComponentFixture<DayPlanScreen>) {
    await fixture.whenStable();
    TestBed.tick();
  }

  function query(fixture: ComponentFixture<DayPlanScreen>, selector: string) {
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
      selector,
    );
  }

  function byTestId(fixture: ComponentFixture<DayPlanScreen>, testid: string) {
    return query(fixture, `[data-testid="${testid}"]`);
  }

  function titlesIn(fixture: ComponentFixture<DayPlanScreen>, group: string) {
    return Array.from(
      byTestId(fixture, `day-plan-group-${group}`)?.querySelectorAll(
        '.lh-task-row__title',
      ) ?? [],
    ).map((title) => title.textContent?.trim());
  }

  function type(input: HTMLInputElement | HTMLTextAreaElement, text: string) {
    input.value = text;
    input.dispatchEvent(new Event('input'));
    TestBed.tick();
  }

  it("groups today's Zadania into Do zrobienia, Zrobione and Pominięte", async () => {
    const fixture = await render(null, TODAY_PLAN);

    expect(byTestId(fixture, 'day-plan-heading')?.textContent?.trim()).toBe(
      'poniedziałek, 16 listopada',
    );
    expect(byTestId(fixture, 'day-plan-planned')).not.toBeNull();
    expect(titlesIn(fixture, 'todo')).toEqual([
      'Zadzwonić do mechanika',
      'Podlać kwiaty',
    ]);
    expect(titlesIn(fixture, 'done')).toEqual(['Odebrać paczkę']);
    expect(titlesIn(fixture, 'skipped')).toEqual(['Zapłacić za prąd']);
    expect(
      query(
        fixture,
        '[data-testid="task-row-plants"] [data-testid="task-row-recurring"]',
      ),
    ).not.toBeNull();
    expect(
      query(
        fixture,
        '[data-testid="task-row-bill"] [data-testid="task-row-catch-up"]',
      ),
    ).not.toBeNull();
    expect(
      byTestId(fixture, 'day-plan-recurring-link')?.getAttribute('href'),
    ).toBe('/day-plan/recurring');
    expect(byTestId(fixture, 'day-plan-settings')?.textContent).toContain(
      'Poranny przegląd',
    );
  });

  it('shows the day axis around the selected day with dots and the all-done check', async () => {
    const fixture = await render(null, TODAY_PLAN);

    const days = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll(
        '.lh-day-axis__day',
      ),
    );
    expect(days).toHaveLength(14);
    expect(days[0].getAttribute('href')).toBe('/day-plan/2026-11-07');
    expect(days[13].getAttribute('href')).toBe('/day-plan/2026-11-20');
    const day = (date: string) => byTestId(fixture, `day-axis-day-${date}`);
    expect(day(TODAY)?.getAttribute('aria-current')).toBe('date');
    expect(
      day('2026-11-14')?.querySelector('[data-testid="day-axis-all-done"]'),
    ).not.toBeNull();
    expect(
      day(TODAY)?.querySelector('[data-testid="day-axis-planned"]'),
    ).not.toBeNull();
    expect(
      day('2026-11-15')?.querySelector('[data-testid="day-axis-unplanned"]'),
    ).not.toBeNull();
  });

  it('ticks a Zadanie into Zrobione and turns the day green once all are done', async () => {
    const fixture = await render(
      null,
      makePlan({
        tasks: [
          makeTask({ id: 'call' }),
          makeTask({ id: 'parcel', status: 'done' }),
        ],
      }),
    );

    query(
      fixture,
      '[data-testid="task-row-call"] [data-testid="task-check"]',
    )?.click();
    TestBed.tick();
    const patch = httpMock.expectOne('/api/day-plan/tasks/call');
    expect(patch.request.body).toEqual({ status: 'done' });
    patch.flush(makeTask({ id: 'call', status: 'done' }));
    await settle(fixture);

    expect(titlesIn(fixture, 'done')).toHaveLength(2);
    expect(byTestId(fixture, 'day-plan-todo-empty')?.textContent).toContain(
      'Wszystko zrobione',
    );
    expect(
      byTestId(fixture, `day-axis-day-${TODAY}`)?.querySelector(
        '[data-testid="day-axis-all-done"]',
      ),
    ).not.toBeNull();
  });

  it('skips and restores a Zadanie of today', async () => {
    const fixture = await render(null, TODAY_PLAN);

    query(
      fixture,
      '[data-testid="task-row-call"] [data-testid="task-row-skip"] button',
    )?.click();
    TestBed.tick();
    const skip = httpMock.expectOne('/api/day-plan/tasks/call');
    expect(skip.request.body).toEqual({ status: 'skipped' });
    skip.flush(makeTask({ id: 'call', status: 'skipped' }));
    await settle(fixture);
    expect(titlesIn(fixture, 'skipped')).toContain('Zadzwonić do mechanika');

    query(
      fixture,
      '[data-testid="task-row-call"] [data-testid="task-row-skip"] button',
    )?.click();
    TestBed.tick();
    const restore = httpMock.expectOne('/api/day-plan/tasks/call');
    expect(restore.request.body).toEqual({ status: 'todo' });
    restore.flush(makeTask({ id: 'call' }));
  });

  it('adds a one-off Zadanie under Do zrobienia', async () => {
    const fixture = await render(null, TODAY_PLAN);

    const input = byTestId(fixture, 'day-plan-add-title') as HTMLInputElement;
    type(input, '  Kupić chleb ');
    byTestId(fixture, 'day-plan-add')?.dispatchEvent(new Event('submit'));
    TestBed.tick();
    const create = httpMock.expectOne(`/api/day-plan/days/${TODAY}/tasks`);
    expect(create.request.method).toBe('POST');
    expect(create.request.body).toEqual({ title: 'Kupić chleb' });
    create.flush(makeTask({ id: 'bread', title: 'Kupić chleb' }));
    await settle(fixture);

    expect(titlesIn(fixture, 'todo')).toContain('Kupić chleb');
    expect(input.value).toBe('');
  });

  it('adds a Zadanie cykliczne with "Powtarzaj…" and reloads the plan to show its occurrence', async () => {
    const fixture = await render(null, TODAY_PLAN);

    type(
      byTestId(fixture, 'day-plan-add-title') as HTMLInputElement,
      'Sprawdź finanse',
    );
    byTestId(fixture, 'day-plan-add-repeat')?.click();
    TestBed.tick();
    expect(
      byTestId(fixture, 'day-plan-add-repeat')?.getAttribute('aria-pressed'),
    ).toBe('true');
    expect(byTestId(fixture, 'day-plan-add-rhythm')?.textContent).toContain(
      'Zadanie cykliczne: Codziennie',
    );

    byTestId(fixture, 'day-plan-add')?.dispatchEvent(new Event('submit'));
    TestBed.tick();
    const create = httpMock.expectOne('/api/day-plan/recurring-tasks');
    expect(create.request.method).toBe('POST');
    expect(create.request.body).toEqual({
      title: 'Sprawdź finanse',
      rhythm: { type: 'daily' },
    });
    create.flush({
      id: 'rt-finances',
      title: 'Sprawdź finanse',
      note: null,
      rhythm: { type: 'daily' },
      active: true,
      ref: null,
    });

    (await awaitRequest(httpMock, `/api/day-plan/days/${TODAY}`)).flush(
      makePlan({
        tasks: [
          ...TODAY_PLAN.tasks,
          makeTask({
            id: 'finances',
            title: 'Sprawdź finanse',
            recurringTaskId: 'rt-finances',
          }),
        ],
      }),
    );
    (
      await awaitRequest(
        httpMock,
        (request) => request.url === '/api/day-plan/days',
      )
    ).flush([]);
    await settle(fixture);

    expect(titlesIn(fixture, 'todo')).toContain('Sprawdź finanse');
    expect(
      byTestId(fixture, 'day-plan-added-recurring')?.textContent,
    ).toContain('Sprawdź finanse');
    expect(byTestId(fixture, 'day-plan-add-rhythm')).toBeNull();
    expect(
      (byTestId(fixture, 'day-plan-add-title') as HTMLInputElement).value,
    ).toBe('');
  });

  it('shows the Odwołanie of a Zadanie with a link to the routine start screen', async () => {
    const fixture = await render(
      null,
      makePlan({
        tasks: [
          makeTask({
            id: 'stretch',
            title: 'Rozciąganie wieczorne',
            ref: {
              kind: 'routine',
              id: 'r1',
              title: 'Rozciąganie 15 min',
              url: '/training/routines/r1',
              done: false,
            },
          }),
        ],
      }),
    );

    const row = byTestId(fixture, 'task-row-stretch');
    expect(
      row?.querySelector('[data-testid="task-row-ref"]')?.textContent,
    ).toContain('Rozciąganie 15 min');
    expect(
      row
        ?.querySelector('[data-testid="task-row-ref-open"]')
        ?.getAttribute('href'),
    ).toBe('/training/routines/r1');
    expect(
      row?.querySelector<HTMLButtonElement>('[data-testid="task-check"]')
        ?.disabled,
    ).toBe(false);
    expect(row?.querySelector('[data-testid="task-row-ref-done"]')).toBeNull();
  });

  it('locks the check of a Zadanie whose routine was done that day', async () => {
    const fixture = await render(
      null,
      makePlan({
        tasks: [
          makeTask({
            id: 'stretch',
            title: 'Rozciąganie wieczorne',
            status: 'done',
            ref: {
              kind: 'routine',
              id: 'r1',
              title: 'Rozciąganie 15 min',
              url: '/training/routines/r1',
              done: true,
            },
          }),
        ],
      }),
    );

    expect(titlesIn(fixture, 'done')).toEqual(['Rozciąganie wieczorne']);
    const row = byTestId(fixture, 'task-row-stretch');
    const check = row?.querySelector<HTMLButtonElement>(
      '[data-testid="task-check"]',
    );
    expect(check?.disabled).toBe(true);
    expect(check?.getAttribute('aria-label')).toBe(
      'Rozciąganie wieczorne — odhaczone samo: rutyna ukończona tego dnia',
    );
    expect(
      row?.querySelector('[data-testid="task-row-ref-done"]'),
    ).not.toBeNull();
    expect(row?.querySelector('[data-testid="task-row-ref-open"]')).toBeNull();
  });

  it('saves the note of a Zadanie', async () => {
    const fixture = await render(null, TODAY_PLAN);

    query(
      fixture,
      '[data-testid="task-row-call"] [data-testid="task-row-body"]',
    )?.click();
    TestBed.tick();
    type(
      byTestId(fixture, 'task-row-note-input') as HTMLTextAreaElement,
      'Zapytać o klocki',
    );
    byTestId(fixture, 'task-row-note-save')?.querySelector('button')?.click();
    TestBed.tick();
    const patch = httpMock.expectOne('/api/day-plan/tasks/call');
    expect(patch.request.body).toEqual({ note: 'Zapytać o klocki' });
    patch.flush(makeTask({ id: 'call', note: 'Zapytać o klocki' }));
    await settle(fixture);

    expect(byTestId(fixture, 'task-row-details')).toBeNull();
    expect(byTestId(fixture, 'task-row-note')?.textContent).toContain(
      'Zapytać o klocki',
    );
  });

  it('removes a Zadanie after confirmation', async () => {
    const fixture = await render(null, TODAY_PLAN);
    const confirmation = fixture.debugElement.injector.get(ConfirmationService);
    vi.spyOn(confirmation, 'confirm').mockImplementation(
      (options: Confirmation) => {
        options.accept?.();
        return confirmation;
      },
    );

    query(
      fixture,
      '[data-testid="task-row-call"] [data-testid="task-row-body"]',
    )?.click();
    TestBed.tick();
    byTestId(fixture, 'task-row-remove')?.querySelector('button')?.click();
    TestBed.tick();
    const remove = httpMock.expectOne('/api/day-plan/tasks/call');
    expect(remove.request.method).toBe('DELETE');
    remove.flush(null);
    await settle(fixture);

    expect(titlesIn(fixture, 'todo')).toEqual(['Podlać kwiaty']);
  });

  it('shows a past day read-only', async () => {
    const fixture = await render(
      '2026-11-13',
      makePlan({
        date: '2026-11-13',
        tasks: [
          makeTask({ id: 'car', title: 'Umyć auto', status: 'skipped' }),
          makeTask({ id: 'stretch', status: 'done' }),
        ],
      }),
    );

    expect(byTestId(fixture, 'day-plan-past')).not.toBeNull();
    expect(byTestId(fixture, 'day-plan-add')).toBeNull();
    expect(byTestId(fixture, 'day-plan-group-todo')).toBeNull();
    expect(byTestId(fixture, 'task-row-skip')).toBeNull();
    const checks = Array.from(
      (
        fixture.nativeElement as HTMLElement
      ).querySelectorAll<HTMLButtonElement>('[data-testid="task-check"]'),
    );
    expect(checks.every((check) => check.disabled)).toBe(true);

    query(
      fixture,
      '[data-testid="task-row-car"] [data-testid="task-row-body"]',
    )?.click();
    TestBed.tick();
    expect(byTestId(fixture, 'task-row-note-input')).toBeNull();
    expect(byTestId(fixture, 'task-row-note-text')?.textContent).toContain(
      'Brak notatki',
    );
  });

  it('says when a past day had no plan', async () => {
    const fixture = await render(
      '2026-11-10',
      makePlan({ date: '2026-11-10', exists: false, plannedAt: null }),
    );

    expect(byTestId(fixture, 'day-plan-empty')?.textContent).toContain(
      'Tego dnia nie było planu',
    );
  });

  it('moves the axis to earlier days', async () => {
    const fixture = await render(null, TODAY_PLAN);

    byTestId(fixture, 'day-axis-earlier')?.click();
    TestBed.tick();
    const earlier = await awaitRequest(
      httpMock,
      (request) => request.url === '/api/day-plan/days',
    );
    expect(earlier.request.params.get('from')).toBe('2026-10-24');
    expect(earlier.request.params.get('to')).toBe('2026-11-06');
    earlier.flush([]);
    await settle(fixture);

    expect(byTestId(fixture, 'day-axis-day-2026-10-24')).not.toBeNull();
    expect(byTestId(fixture, `day-axis-day-${TODAY}`)).toBeNull();
  });
});
