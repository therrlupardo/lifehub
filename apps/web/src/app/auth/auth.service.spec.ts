import {
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { credentialsInterceptor } from './credentials.interceptor';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([credentialsInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('starts unauthenticated', () => {
    expect(service.authenticated()).toBe(false);
  });

  it('sets authenticated on successful login and sends credentials', () => {
    let result: boolean | undefined;
    service.login('secret').subscribe((ok) => (result = ok));

    const req = httpMock.expectOne('/api/auth/login');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ password: 'secret' });
    expect(req.request.withCredentials).toBe(true);
    req.flush({ authenticated: true });

    expect(result).toBe(true);
    expect(service.authenticated()).toBe(true);
  });

  it('stays unauthenticated when login is rejected (401)', () => {
    let result: boolean | undefined;
    service.login('wrong').subscribe((ok) => (result = ok));

    httpMock
      .expectOne('/api/auth/login')
      .flush(
        { message: 'Invalid password' },
        { status: 401, statusText: 'Unauthorized' },
      );

    expect(result).toBe(false);
    expect(service.authenticated()).toBe(false);
  });

  it('reflects the session check result', () => {
    service.checkSession().subscribe();
    httpMock.expectOne('/api/auth/session').flush({ authenticated: true });
    expect(service.authenticated()).toBe(true);
  });

  it('clears state on logout', () => {
    service.checkSession().subscribe();
    httpMock.expectOne('/api/auth/session').flush({ authenticated: true });
    expect(service.authenticated()).toBe(true);

    service.logout().subscribe();
    httpMock.expectOne('/api/auth/logout').flush(null);
    expect(service.authenticated()).toBe(false);
  });
});
