import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import type { RoutineNotificationRuleView } from '@lifehub/domain';
import { awaitRequest } from '../../goals/goal-details/http-testing';
import { RoutineReminderEditor } from './routine-reminder-editor';

const RULE: RoutineNotificationRuleView = {
  id: 'rule-1',
  kind: 'routine',
  routineId: 'r1',
  routineName: 'Poranne rozciąganie',
  rhythm: { type: 'monthDays', days: ['last'] },
  time: '19:30',
  enabled: true,
};

const ROUTINES = [
  { id: 'r1', name: 'Poranne rozciąganie', type: 'stretching', items: [] },
];

describe('RoutineReminderEditor', () => {
  let httpMock: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        provideRouter([
          { path: 'training/reminders', children: [] },
          {
            path: 'training/reminders/new',
            component: RoutineReminderEditor,
          },
          {
            path: 'training/reminders/:id/edit',
            component: RoutineReminderEditor,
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

  async function open(url: string): Promise<ComponentFixture<unknown>> {
    void harness.navigateByUrl(url);
    (await awaitRequest(httpMock, '/api/training/routines')).flush(ROUTINES);
    return harness.fixture;
  }

  it('edits a routine rule picked out of the routine rules', async () => {
    const fixture = await open('/training/reminders/rule-1/edit');
    (
      await awaitRequest(httpMock, '/api/notifications/rules?kind=routine')
    ).flush([RULE]);
    await fixture.whenStable();

    expect(harness.routeNativeElement?.textContent).toContain(
      'Edytuj przypomnienie',
    );
    expect(el('reminder-schedule')?.textContent).toContain(
      'Co miesiąc: ostatni, 19:30',
    );
    expect(el('reminder-delete')).toBeTruthy();
  });

  it('says so when the edited rule is gone', async () => {
    const fixture = await open('/training/reminders/gone/edit');
    (
      await awaitRequest(httpMock, '/api/notifications/rules?kind=routine')
    ).flush([RULE]);
    await fixture.whenStable();

    expect(el('reminder-missing')).toBeTruthy();
    expect(el('reminder-form')).toBeNull();
  });

  it('adds a new rule and returns to the list on cancel', async () => {
    const fixture = await open('/training/reminders/new');
    await fixture.whenStable();

    expect(harness.routeNativeElement?.textContent).toContain(
      'Nowe przypomnienie',
    );
    expect(el('reminder-delete')).toBeNull();
    el('reminder-cancel')?.querySelector('button')?.click();
    await fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/training/reminders');
  });
});
