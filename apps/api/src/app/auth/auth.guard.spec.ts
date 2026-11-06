import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { OwnerService } from '../user/owner.service';
import { AuthenticatedRequest } from './authenticated-request';
import { AuthGuard } from './auth.guard';
import { AuthService, SESSION_COOKIE } from './auth.service';

const OWNER_ID = 'owner-uuid';

function fakeOwnerService(): OwnerService {
  return { getOwnerId: () => OWNER_ID } as unknown as OwnerService;
}

function contextWithCookies(cookies: Record<string, string>): {
  context: ExecutionContext;
  request: AuthenticatedRequest;
} {
  const request = { cookies } as AuthenticatedRequest;
  const context = {
    getHandler: () => () => undefined,
    getClass: () => class {},
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => ({}),
      getNext: () => undefined,
    }),
  } as unknown as ExecutionContext;
  return { context, request };
}

describe('AuthGuard', () => {
  let auth: AuthService;
  let reflector: Reflector;
  let guard: AuthGuard;
  let validToken: string;

  beforeEach(() => {
    auth = new AuthService(
      new JwtService({ secret: 'test-secret' }),
      fakeOwnerService(),
    );
    validToken = auth.issueToken();
    reflector = new Reflector();
    guard = new AuthGuard(auth, reflector);
  });

  it('allows public routes without a cookie', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(true);
    const { context } = contextWithCookies({});
    expect(guard.canActivate(context)).toBe(true);
  });

  it('allows a protected route when a valid session cookie is present, and sets request.user', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
    const { context, request } = contextWithCookies({
      [SESSION_COOKIE]: validToken,
    });
    expect(guard.canActivate(context)).toBe(true);
    expect(request.user).toEqual({ id: OWNER_ID });
  });

  it('rejects a protected route with no cookie as 401, and does not set request.user', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
    const { context, request } = contextWithCookies({});
    expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
    expect(request.user).toBeUndefined();
  });

  it('rejects a protected route with an invalid cookie as 401, and does not set request.user', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
    const { context, request } = contextWithCookies({
      [SESSION_COOKIE]: 'not-a-jwt',
    });
    expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
    expect(request.user).toBeUndefined();
  });
});
