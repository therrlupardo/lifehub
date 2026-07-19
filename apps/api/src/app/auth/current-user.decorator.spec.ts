import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { AuthenticatedRequest } from './authenticated-request';
import { currentUserFactory } from './current-user.decorator';

function contextWithRequest(request: AuthenticatedRequest): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => ({}),
      getNext: () => undefined,
    }),
  } as unknown as ExecutionContext;
}

describe('currentUserFactory', () => {
  it("returns request.user.id when it's present", () => {
    const context = contextWithRequest({
      user: { id: 'owner-uuid' },
    } as AuthenticatedRequest);

    expect(currentUserFactory(undefined, context)).toBe('owner-uuid');
  });

  it('throws UnauthorizedException when request.user is absent', () => {
    const context = contextWithRequest({} as AuthenticatedRequest);

    expect(() => currentUserFactory(undefined, context)).toThrow(
      UnauthorizedException,
    );
  });
});
