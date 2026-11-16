import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import type { NotificationRuleView } from '@lifehub/domain';
import { awaitRequest } from '../../goals/goal-details/http-testing';
import { DayPlanReminderEditor } from './day-plan-reminder-editor';

const RULES: NotificationRuleView[] = [
  {
    id: 'evening-1',
    kind: 'evening-planning',
    rhythm: { type: 'daily' },
    time: '21:00',
    enabled: true,
  },
  {
    id: 'custom-1',
    kind: 'custom',
    title: 'Podlej kwiaty',
    body: '',
    target: 'day-plan',
    rhythm: { type: 'daily' },
    time: '10:00',
    enabled: true,
  },
];

describe('DayPlanReminderEditor', () => {
  let httpMock: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        provideRouter([
          { path: 'day-plan', children: [] },
          { path: 'day-plan/reminders/new', component: DayPlanReminderEditor },
          {
            path: 'day-plan/reminders/:id/edit',
            component: DayPlanReminderEditor,
          },
        ]),
      ],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => httpMock.verify());

  function el(testid: string): HTMLElement | null {
    return (harness.routeNativeElement as HTMLElement).querySelector(
      `[data-testid="${testid}"]`,
    );
  }

  it('edits a Plan dnia rule picked out of the rules, keeping its kind', async () => {
    void harness.navigateByUrl('/day-plan/reminders/evening-1/edit');
    (await awaitRequest(httpMock, '/api/notifications/rules')).flush(RULES);
    await harness.fixture.whenStable();

    expect(el('reminder-kind')?.textContent).toContain('Wieczorne planowanie');
    expect(el('reminder-kind-select')).toBeNull();
    expect(el('reminder-preview')?.textContent).toContain('Ułóż plan na jutro');
  });

  it('does not edit a rule of another kind', async () => {
    void harness.navigateByUrl('/day-plan/reminders/custom-1/edit');
    (await awaitRequest(httpMock, '/api/notifications/rules')).flush(RULES);
    await harness.fixture.whenStable();

    expect(el('reminder-missing')).toBeTruthy();
    expect(el('reminder-form')).toBeNull();
  });

  it('adds a Poranny przegląd by default, or the kind asked for, and switches', async () => {
    await harness.navigateByUrl('/day-plan/reminders/new');
    await harness.fixture.whenStable();
    expect(el('reminder-preview')?.textContent).toContain('Dziś:');
    expect(el('reminder-schedule')?.textContent).toContain('07:00');

    const evening = [
      ...(el('reminder-kind-select')?.querySelectorAll<HTMLElement>(
        '.p-togglebutton',
      ) ?? []),
    ].find((button) => button.textContent?.includes('Wieczorne'));
    evening?.click();
    await harness.fixture.whenStable();
    expect(el('reminder-preview')?.textContent).toContain('Ułóż plan na jutro');
    expect(el('reminder-schedule')?.textContent).toContain('21:00');

    await harness.navigateByUrl(
      '/day-plan/reminders/new?kind=evening-planning',
    );
    await harness.fixture.whenStable();
    expect(el('reminder-schedule')?.textContent).toContain('21:00');
  });

  it('returns to the Plan dnia on cancel', async () => {
    await harness.navigateByUrl('/day-plan/reminders/new');
    await harness.fixture.whenStable();

    el('reminder-cancel')?.querySelector('button')?.click();
    await harness.fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/day-plan');
  });
});
