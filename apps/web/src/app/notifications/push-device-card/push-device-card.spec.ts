import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { awaitRequest } from '../../goals/goal-details/http-testing';
import { PushDevice } from '../push-device.service';
import { PushDeviceCard } from './push-device-card';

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

describe('PushDeviceCard', () => {
  let httpMock: HttpTestingController;
  let device: ReturnType<typeof fakeDevice>;

  async function render(
    options: {
      supported?: boolean;
      publicKey?: string | null;
      compact?: boolean;
      enabledBefore?: boolean;
    } = {},
  ): Promise<ComponentFixture<PushDeviceCard>> {
    device = fakeDevice(options.supported ?? true);
    device.enabledBefore.set(options.enabledBefore ?? false);
    await TestBed.configureTestingModule({
      imports: [PushDeviceCard],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideNoopAnimations(),
        { provide: PushDevice, useValue: device },
      ],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(PushDeviceCard);
    fixture.componentRef.setInput('compact', options.compact ?? false);
    (await awaitRequest(httpMock, '/api/notifications/vapid-public-key')).flush(
      {
        publicKey: options.publicKey === undefined ? 'BKey' : options.publicKey,
      },
    );
    await fixture.whenStable();
    return fixture;
  }

  function el(fixture: ComponentFixture<PushDeviceCard>, testid: string) {
    return (fixture.nativeElement as HTMLElement).querySelector(
      `[data-testid="${testid}"]`,
    ) as HTMLElement | null;
  }

  afterEach(() => httpMock.verify());

  it('enables push on this device with the server key', async () => {
    const fixture = await render();

    expect(el(fixture, 'push-off')).toBeTruthy();
    el(fixture, 'push-enable')?.querySelector('button')?.click();
    await fixture.whenStable();

    expect(device.enable).toHaveBeenCalledWith('BKey');
  });

  it('offers to re-enable or forget a subscription that stopped working', async () => {
    const fixture = await render({ enabledBefore: true });

    expect(el(fixture, 'push-lost')).toBeTruthy();
    el(fixture, 'push-forget')?.querySelector('button')?.click();
    await fixture.whenStable();

    expect(device.forget).toHaveBeenCalled();
  });

  it('explains when push is unsupported or not configured', async () => {
    const unsupported = await render({ supported: false });
    expect(el(unsupported, 'push-unsupported')).toBeTruthy();

    TestBed.resetTestingModule();
    const unconfigured = await render({ publicKey: null });
    expect(el(unconfigured, 'push-unconfigured')).toBeTruthy();
  });

  it('is a one-line status linking to Powiadomienia when compact', async () => {
    const fixture = await render({ compact: true, enabledBefore: true });

    const summary = el(fixture, 'push-device-summary');
    expect(summary?.getAttribute('href')).toBe('/notifications');
    expect(summary?.textContent).toContain('przestały działać');
    expect(el(fixture, 'push-enable')).toBeNull();
  });
});
