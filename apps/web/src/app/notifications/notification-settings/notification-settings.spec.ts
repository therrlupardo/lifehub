import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import type { NotificationRuleView } from '@lifehub/domain';
import { awaitRequest } from '../../goals/goal-details/http-testing';
import { PushDevice } from '../push-device.service';
import { NotificationSettings } from './notification-settings';

const RULES: NotificationRuleView[] = [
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
    id: 'custom-1',
    kind: 'custom',
    title: 'Podlej kwiaty',
    body: '',
    target: 'day-plan',
    rhythm: { type: 'weekdays', weekdays: [5] },
    time: '10:00',
    enabled: true,
  },
  {
    id: 'morning-1',
    kind: 'morning-review',
    rhythm: { type: 'daily' },
    time: '07:00',
    enabled: true,
  },
  {
    id: 'evening-1',
    kind: 'evening-planning',
    rhythm: { type: 'daily' },
    time: '21:00',
    enabled: true,
  },
];

describe('NotificationSettings', () => {
  let httpMock: HttpTestingController;

  async function render(
    rules: NotificationRuleView[] = RULES,
  ): Promise<ComponentFixture<NotificationSettings>> {
    await TestBed.configureTestingModule({
      imports: [NotificationSettings],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideNoopAnimations(),
        {
          provide: PushDevice,
          useValue: {
            supported: true,
            subscription: signal(null),
            permission: signal('default'),
            enabledBefore: signal(false),
          },
        },
      ],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(NotificationSettings);
    (await awaitRequest(httpMock, '/api/notifications/rules')).flush(rules);
    (await awaitRequest(httpMock, '/api/notifications/vapid-public-key')).flush(
      { publicKey: 'BKey' },
    );
    await fixture.whenStable();
    return fixture;
  }

  function el(fixture: ComponentFixture<NotificationSettings>, testid: string) {
    return (fixture.nativeElement as HTMLElement).querySelector(
      `[data-testid="${testid}"]`,
    ) as HTMLElement | null;
  }

  afterEach(() => httpMock.verify());

  it('shows the device card and lists only the Własne Przypomnienia', async () => {
    const fixture = await render();

    expect(el(fixture, 'push-device')).toBeTruthy();
    const row = el(fixture, 'reminder-custom-1');
    expect(row?.textContent).toContain('10:00');
    expect(row?.textContent).toContain('Podlej kwiaty');
    expect(row?.textContent).toContain('So');
    expect(el(fixture, 'reminder-rule-1')).toBeNull();
  });

  it('links adding and editing to the custom reminder form', async () => {
    const fixture = await render();

    expect(el(fixture, 'custom-add')?.getAttribute('href')).toBe(
      '/notifications/new',
    );
    expect(el(fixture, 'reminder-edit')?.getAttribute('href')).toBe(
      '/notifications/custom-1/edit',
    );
  });

  it('links to the training reminders with their count', async () => {
    const fixture = await render();

    const shortcut = el(fixture, 'module-training');
    expect(shortcut?.getAttribute('href')).toBe('/training/reminders');
    expect(shortcut?.textContent).toContain('1');
  });

  it('links to the Plan dnia reminders with their count', async () => {
    const fixture = await render();

    const shortcut = el(fixture, 'module-day-plan');
    expect(shortcut?.getAttribute('href')).toBe('/day-plan');
    expect(shortcut?.textContent).toContain('2');
    expect(el(fixture, 'custom-rules')?.textContent).not.toContain(
      'Poranny przegląd',
    );
  });

  it('suggests a first reminder when there are none', async () => {
    const fixture = await render([RULES[0]]);

    expect(el(fixture, 'custom-empty')?.textContent).toContain('Podlej kwiaty');
  });
});
