import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import type { CustomNotificationRuleView } from '@lifehub/domain';
import { awaitRequest } from '../../goals/goal-details/http-testing';
import { CustomReminderEditor } from './custom-reminder-editor';

const RULE: CustomNotificationRuleView = {
  id: 'custom-1',
  kind: 'custom',
  title: 'Podlej kwiaty',
  body: '',
  target: 'day-plan',
  rhythm: { type: 'weekdays', weekdays: [5] },
  time: '10:00',
  enabled: true,
};

describe('CustomReminderEditor', () => {
  let httpMock: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        provideRouter([
          { path: 'notifications', children: [] },
          { path: 'notifications/new', component: CustomReminderEditor },
          { path: 'notifications/:id/edit', component: CustomReminderEditor },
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

  it('edits a custom rule picked out of the custom rules', async () => {
    void harness.navigateByUrl('/notifications/custom-1/edit');
    (
      await awaitRequest(httpMock, '/api/notifications/rules?kind=custom')
    ).flush([RULE]);
    await harness.fixture.whenStable();

    expect(harness.routeNativeElement?.textContent).toContain(
      'Edytuj przypomnienie',
    );
    expect((el('reminder-title') as HTMLInputElement).value).toBe(
      'Podlej kwiaty',
    );
    expect(el('reminder-schedule')?.textContent).toContain('10:00');
  });

  it('says so when the edited rule is gone', async () => {
    void harness.navigateByUrl('/notifications/gone/edit');
    (
      await awaitRequest(httpMock, '/api/notifications/rules?kind=custom')
    ).flush([RULE]);
    await harness.fixture.whenStable();

    expect(el('reminder-missing')).toBeTruthy();
    expect(el('reminder-form')).toBeNull();
  });

  it('adds a new rule without loading anything and returns on cancel', async () => {
    await harness.navigateByUrl('/notifications/new');
    await harness.fixture.whenStable();

    expect(harness.routeNativeElement?.textContent).toContain(
      'Nowe przypomnienie',
    );
    expect(el('reminder-title')).toBeTruthy();
    el('reminder-cancel')?.querySelector('button')?.click();
    await harness.fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/notifications');
  });
});
