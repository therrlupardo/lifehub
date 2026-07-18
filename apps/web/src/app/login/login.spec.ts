import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Login } from './login';

describe('Login', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  async function typePasswordAndSubmit(password: string) {
    const fixture = TestBed.createComponent(Login);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;

    const input = compiled.querySelector<HTMLInputElement>(
      '[data-testid="password-input"]',
    );
    if (!input) throw new Error('password input not found');
    input.value = password;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    const formEl = compiled.querySelector('form');
    if (!formEl) throw new Error('form not found');
    formEl.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    return { fixture, compiled };
  }

  it('shows an error when the password is rejected', async () => {
    const { fixture, compiled } = await typePasswordAndSubmit('wrong');

    httpMock
      .expectOne('/api/auth/login')
      .flush(
        { message: 'Invalid password' },
        { status: 401, statusText: 'Unauthorized' },
      );
    await fixture.whenStable();

    expect(
      compiled.querySelector('[data-testid="login-error"]'),
    ).toBeTruthy();
  });

  it('posts the entered password on submit', async () => {
    const { fixture } = await typePasswordAndSubmit('secret');

    const req = httpMock.expectOne('/api/auth/login');
    expect(req.request.body).toEqual({ password: 'secret' });
    req.flush({ authenticated: true });
    await fixture.whenStable();
  });
});
