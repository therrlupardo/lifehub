import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import type { NotificationRuleView } from '@lifehub/domain';
import { awaitRequest } from '../../goals/goal-details/http-testing';
import { DayPlanReminders } from './day-plan-reminders';

const RULES: NotificationRuleView[] = [
  {
    id: 'morning-1',
    kind: 'morning-review',
    rhythm: { type: 'daily' },
    time: '07:00',
    enabled: true,
  },
  {
    id: 'rule-1',
    kind: 'routine',
    routineId: 'r1',
    routineName: 'Poranne rozciąganie',
    rhythm: { type: 'daily' },
    time: '08:15',
    enabled: true,
  },
  {
    id: 'evening-1',
    kind: 'evening-planning',
    rhythm: { type: 'weekdays', weekdays: [0, 1, 2, 3, 4] },
    time: '21:00',
    enabled: false,
  },
];

describe('DayPlanReminders', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DayPlanReminders],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideNoopAnimations(),
      ],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  function el(fixture: ComponentFixture<DayPlanReminders>, testid: string) {
    return (fixture.nativeElement as HTMLElement).querySelector(
      `[data-testid="${testid}"]`,
    ) as HTMLElement | null;
  }

  async function render(
    rules: NotificationRuleView[],
    defaultsFail = false,
  ): Promise<ComponentFixture<DayPlanReminders>> {
    const fixture = TestBed.createComponent(DayPlanReminders);
    const defaults = await awaitRequest(
      httpMock,
      '/api/notifications/defaults/day-plan',
    );
    expect(defaults.request.method).toBe('POST');
    if (defaultsFail) {
      defaults.flush('down', { status: 503, statusText: 'Unavailable' });
    } else {
      defaults.flush(null);
    }
    (await awaitRequest(httpMock, '/api/notifications/rules')).flush(rules);
    await fixture.whenStable();
    return fixture;
  }

  it('gives the default rules first, then lists only the Plan dnia ones', async () => {
    const fixture = await render(RULES);

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Poranny przegląd');
    expect(text).toContain('Wieczorne planowanie');
    expect(text).not.toContain('Poranne rozciąganie');
    expect(
      el(fixture, 'reminder-morning-1')
        ?.querySelector('[data-testid="reminder-edit"]')
        ?.getAttribute('href'),
    ).toBe('/day-plan/reminders/morning-1/edit');
    expect(el(fixture, 'day-plan-reminder-add')?.getAttribute('href')).toBe(
      '/day-plan/reminders/new',
    );
  });

  it('suggests a reminder when the user deleted every one', async () => {
    const fixture = await render([RULES[1]]);

    expect(el(fixture, 'day-plan-reminders-empty')).toBeTruthy();
  });

  it('still lists the rules, with a warning, when giving the defaults fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    const fixture = await render(RULES, true);

    expect(warn).toHaveBeenCalled();
    expect(el(fixture, 'reminder-evening-1')).toBeTruthy();
  });

  it('asks for the defaults only once when the list reloads', async () => {
    const fixture = await render(RULES);

    el(fixture, 'reminder-evening-1')
      ?.querySelector<HTMLElement>('[data-testid="reminder-toggle"] button')
      ?.click();
    httpMock
      .expectOne('/api/notifications/rules/evening-1')
      .flush({ ...RULES[2], enabled: true });
    (await awaitRequest(httpMock, '/api/notifications/rules')).flush(RULES);
    await fixture.whenStable();

    httpMock.expectNone('/api/notifications/defaults/day-plan');
  });
});
