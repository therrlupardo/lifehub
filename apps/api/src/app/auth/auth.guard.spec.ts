import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { AuthGuard } from './auth.guard';
import { AuthService, SESSION_COOKIE } from './auth.service';

function contextWithCookies(cookies: Record<string, string>): ExecutionContext {
  return {
    getHandler: () => () => undefined,
    getClass: () => class {},
    switchToHttp: () => ({
      getRequest: () => ({ cookies }),
      getResponse: () => ({}),
      getNext: () => undefined,
    }),
  } as unknown as ExecutionContext;
}

describe('AuthGuard', () => {
  let auth: AuthService;
  let reflector: Reflector;
  let guard: AuthGuard;
  let validToken: string;

  beforeEach(() => {
    auth = new AuthService(new JwtService({ secret: 'test-secret' }));
    validToken = auth.issueToken();
    reflector = new Reflector();
    guard = new AuthGuard(auth, reflector);
  });

  it('allows public routes without a cookie', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(true);
    expect(guard.canActivate(contextWithCookies({}))).toBe(true);
  });

  it('allows a protected route when a valid session cookie is present', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
    const ctx = contextWithCookies({ [SESSION_COOKIE]: validToken });
    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('blocks a protected route with no cookie', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
    expect(guard.canActivate(contextWithCookies({}))).toBe(false);
  });

  it('blocks a protected route with an invalid cookie', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
    const ctx = contextWithCookies({ [SESSION_COOKIE]: 'not-a-jwt' });
    expect(guard.canActivate(ctx)).toBe(false);
  });
});
