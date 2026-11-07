import {
  HttpClient,
  HttpContext,
  HttpErrorResponse,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { AuthService } from '../auth/auth.service';
import { errorInterceptor, ROUTE_RESOURCE } from './error.interceptor';

describe('errorInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let router: Router;
  let messages: MessageService;
  let auth: AuthService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
        MessageService,
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    messages = TestBed.inject(MessageService);
    auth = TestBed.inject(AuthService);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    vi.spyOn(messages, 'add');
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => httpMock.verify());

  /** Fires a GET, answers it with `status` and returns what the caller got. */
  function fail(
    status: number,
    url = '/api/goals',
    context?: HttpContext,
  ): unknown {
    let received: unknown;
    http.get(url, { context }).subscribe({ error: (e) => (received = e) });
    const request = httpMock.expectOne(url);
    if (status === 0) request.error(new ProgressEvent('error'));
    else request.flush(null, { status, statusText: 'Error' });
    return received;
  }

  it('re-throws every error to the caller', () => {
    expect(fail(500)).toBeInstanceOf(HttpErrorResponse);
  });

  it('401: expires the session and sends to login with the returnUrl', () => {
    const expire = vi.spyOn(auth, 'expire');
    fail(401);
    expect(expire).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/login'], {
      queryParams: { returnUrl: '/' },
    });
  });

  it('401 from the auth API (wrong password) is left to the caller', () => {
    fail(401, '/api/auth/login');
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('403: shows the access-denied page', () => {
    fail(403);
    expect(router.navigate).toHaveBeenCalledWith(['/access-denied'], {
      skipLocationChange: true,
    });
    expect(messages.add).not.toHaveBeenCalled();
  });

  it('404 of the route resource: shows the not-found page', () => {
    fail(404, '/api/goals/x', new HttpContext().set(ROUTE_RESOURCE, true));
    expect(router.navigate).toHaveBeenCalledWith(['/not-found'], {
      skipLocationChange: true,
    });
  });

  it('404 of any other request is left to the caller', () => {
    fail(404);
    expect(router.navigate).not.toHaveBeenCalled();
    expect(messages.add).not.toHaveBeenCalled();
  });

  it('0 (no connection): toasts the connection error', () => {
    fail(0);
    expect(messages.add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'error',
        summary: 'Brak połączenia',
      }),
    );
  });

  it('5xx: toasts a server error and logs the details', () => {
    fail(503);
    expect(messages.add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'error',
        summary: 'Coś poszło nie tak',
      }),
    );
    expect(console.warn).toHaveBeenCalled();
  });

  it('shows one toast for a burst of identical failures', () => {
    fail(502);
    fail(502);
    expect(messages.add).toHaveBeenCalledTimes(1);
  });

  it.each([400, 422])('%i (validation) is left to the form', (status) => {
    fail(status);
    expect(router.navigate).not.toHaveBeenCalled();
    expect(messages.add).not.toHaveBeenCalled();
  });
});
