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

  async function render(
    supported = true,
    publicKey: string | null = 'BKey',
  ): Promise<ComponentFixture<ReminderSettings>> {
    device = fakeDevice(supported);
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
    (await awaitRequest(httpMock, '/api/notifications/vapid-public-key')).flush(
      { publicKey },
    );
    (await awaitRequest(httpMock, '/api/training/routines')).flush([
      { id: 'r1', name: 'Poranne rozciąganie', type: 'stretching', items: [] },
    ]);
    (
      await awaitRequest(httpMock, '/api/notifications/rules?kind=routine')
    ).flush([RULE]);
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

  it('enables push on this device with the server key', async () => {
    const fixture = await render();

    el(fixture, 'push-enable')?.querySelector('button')?.click();
    await fixture.whenStable();

    expect(device.enable).toHaveBeenCalledWith('BKey');
  });

  it('explains when push is unsupported or not configured', async () => {
    const unsupported = await render(false);
    expect(el(unsupported, 'push-unsupported')).toBeTruthy();

    TestBed.resetTestingModule();
    const unconfigured = await render(true, null);
    expect(el(unconfigured, 'push-unconfigured')).toBeTruthy();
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
        'lh-reminders__item--off',
      ),
    ).toBe(true);
  });
});
