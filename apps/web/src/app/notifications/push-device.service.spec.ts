import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { SwPush } from '@angular/service-worker';
import { MessageService } from 'primeng/api';
import { BehaviorSubject } from 'rxjs';
import { PushDevice } from './push-device.service';

const ENDPOINT = 'https://fcm.googleapis.com/fcm/send/abc';

function fakeSubscription(): PushSubscription {
  return {
    endpoint: ENDPOINT,
    toJSON: () => ({ endpoint: ENDPOINT, keys: { p256dh: 'p', auth: 'a' } }),
  } as unknown as PushSubscription;
}

describe('PushDevice', () => {
  let httpMock: HttpTestingController;
  let subscription$: BehaviorSubject<PushSubscription | null>;
  let swPush: {
    isEnabled: boolean;
    subscription: BehaviorSubject<PushSubscription | null>;
    requestSubscription: ReturnType<typeof vi.fn>;
    unsubscribe: ReturnType<typeof vi.fn>;
  };
  let messages: { add: ReturnType<typeof vi.fn> };

  function setUp(enabled = true): PushDevice {
    subscription$ = new BehaviorSubject<PushSubscription | null>(null);
    swPush = {
      isEnabled: enabled,
      subscription: subscription$,
      requestSubscription: vi.fn(async () => {
        const subscription = fakeSubscription();
        subscription$.next(subscription);
        return subscription;
      }),
      unsubscribe: vi.fn(async () => subscription$.next(null)),
    };
    messages = { add: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SwPush, useValue: swPush },
        { provide: MessageService, useValue: messages },
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
    return TestBed.inject(PushDevice);
  }

  beforeEach(() => localStorage.clear());
  afterEach(() => httpMock.verify());

  it('subscribes with the VAPID key and registers the device', async () => {
    const device = setUp();

    const enabling = device.enable('BPublicKey');
    await vi.waitFor(() =>
      expect(swPush.requestSubscription).toHaveBeenCalledWith({
        serverPublicKey: 'BPublicKey',
      }),
    );
    const request = await vi.waitFor(() =>
      httpMock.expectOne('/api/notifications/subscriptions'),
    );
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      endpoint: ENDPOINT,
      keys: { p256dh: 'p', auth: 'a' },
    });
    request.flush(null);
    await enabling;

    expect(device.subscription()).not.toBeNull();
    expect(device.enabledBefore()).toBe(true);
  });

  it('unregisters and unsubscribes on disable', async () => {
    const device = setUp();
    subscription$.next(fakeSubscription());
    TestBed.tick();

    const disabling = device.disable();
    const request = await vi.waitFor(() =>
      httpMock.expectOne('/api/notifications/subscriptions'),
    );
    expect(request.request.method).toBe('DELETE');
    expect(request.request.body).toEqual({ endpoint: ENDPOINT });
    request.flush(null);
    await disabling;

    expect(swPush.unsubscribe).toHaveBeenCalled();
    expect(device.enabledBefore()).toBe(false);
  });

  it('re-registers a live subscription when the app opens', () => {
    const device = setUp();
    subscription$.next(fakeSubscription());

    device.verifyOnStartup();

    httpMock.expectOne('/api/notifications/subscriptions').flush(null);
    expect(messages.add).not.toHaveBeenCalled();
  });

  it('warns loudly when a subscription enabled earlier is gone', () => {
    localStorage.setItem('lh-push-enabled', '1');
    const device = setUp();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    device.verifyOnStartup();

    expect(messages.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'warn', sticky: true }),
    );
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('stays quiet when push was never enabled or is unsupported', () => {
    setUp().verifyOnStartup();
    expect(messages.add).not.toHaveBeenCalled();

    TestBed.resetTestingModule();
    localStorage.setItem('lh-push-enabled', '1');
    setUp(false).verifyOnStartup();
    expect(messages.add).not.toHaveBeenCalled();
  });
});
