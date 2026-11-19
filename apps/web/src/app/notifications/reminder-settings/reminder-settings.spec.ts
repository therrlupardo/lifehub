import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import type { RoutineNotificationRuleView } from '@lifehub/domain';
import { awaitRequest } from '../../goals/goal-details/http-testing';
import { PushDevice } from '../push-device.service';
import { ReminderSettings } from './reminder-settings';

const RULE: RoutineNotificationRuleView = {
  id: 'rule-1',
  kind: 'routine',
  routineId: 'r1',
  routineName: 'Poranne rozciąganie',
  rhythm: { type: 'weekdays', weekdays: [0, 1, 2, 3, 4, 5, 6] },
  time: '08:15',
  enabled: true,
};

function fakeDevice(supported: boolean) {
  return {
    supported,
    subscription: signal<PushSubscription | null>(null),
    permission: signal<NotificationPermission>('default'),
    enabledBefore: signal(false),
    enable: vi.fn(async () => undefined),
    disable: vi.fn(async () => undefined),
    forget: vi.fn(),
  };
}

describe('ReminderSettings', () => {
  let httpMock: HttpTestingController;
  let device: ReturnType<typeof fakeDevice>;

  async function render(): Promise<ComponentFixture<ReminderSettings>> {
    device = fakeDevice(true);
    await TestBed.configureTestingModule({
      imports: [ReminderSettings],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideNoopAnimations(),
        { provide: PushDevice, useValue: device },
      ],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(ReminderSettings);
    (await awaitRequest(httpMock, '/api/training/routines')).flush([
      { id: 'r1', name: 'Poranne rozciąganie', type: 'stretching', items: [] },
    ]);
    (
      await awaitRequest(httpMock, '/api/notifications/rules?kind=routine')
    ).flush([RULE]);
    (await awaitRequest(httpMock, '/api/notifications/vapid-public-key')).flush(
      { publicKey: 'BKey' },
    );
    await fixture.whenStable();
    return fixture;
  }

  function el(fixture: ComponentFixture<ReminderSettings>, testid: string) {
    return (fixture.nativeElement as HTMLElement).querySelector(
      `[data-testid="${testid}"]`,
    ) as HTMLElement | null;
  }

  afterEach(() => httpMock.verify());

  it('lists the routine rules with their time and Rytm', async () => {
    const fixture = await render();

    const row = el(fixture, 'reminder-rule-1');
    expect(row?.textContent).toContain('08:15');
    expect(row?.textContent).toContain('Poranne rozciąganie');
    expect(row?.textContent).toContain('Codziennie');
  });

  it('links adding and editing to the shared reminder form', async () => {
    const fixture = await render();

    expect(el(fixture, 'reminder-add')?.getAttribute('href')).toBe(
      '/training/reminders/new',
    );
    expect(el(fixture, 'reminder-edit')?.getAttribute('href')).toBe(
      '/training/reminders/rule-1/edit',
    );
  });

  it("summarises this device's push state, fixed on the Powiadomienia screen", async () => {
    const fixture = await render();

    const summary = el(fixture, 'push-device-summary');
    expect(summary?.textContent).toContain('wyłączone');
    expect(summary?.getAttribute('href')).toBe('/notifications');
    expect(el(fixture, 'push-enable')).toBeNull();
  });

  it('pauses a rule through PATCH and reloads the list', async () => {
    const fixture = await render();

    el(fixture, 'reminder-toggle')?.querySelector('button')?.click();
    const patch = await awaitRequest(
      httpMock,
      '/api/notifications/rules/rule-1',
    );
    expect(patch.request.method).toBe('PATCH');
    expect(patch.request.body).toEqual({ enabled: false });
    patch.flush({ ...RULE, enabled: false });

    (
      await awaitRequest(httpMock, '/api/notifications/rules?kind=routine')
    ).flush([{ ...RULE, enabled: false }]);
    await fixture.whenStable();
    expect(
      el(fixture, 'reminder-rule-1')?.classList.contains(
        'lh-reminder-list__item--off',
      ),
    ).toBe(true);
  });
});
