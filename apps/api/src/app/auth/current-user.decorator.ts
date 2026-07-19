import {
  createParamDecorator,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthenticatedRequest } from './authenticated-request';

/**
 * Extracts the authenticated user's id from `request.user` (set by {@link AuthGuard}).
 *
 * This is the entry point for per-user isolation: handlers reading or writing
 * per-user data (see `libs/database/README.md` — "Granica własności") must obtain
 * the `userId` from here, never from a request body or query param, so every
 * repository call is scoped to `where: { userId }` of the actual caller.
 *
 * Throws {@link UnauthorizedException} if `request.user` is absent — the global
 * guard guarantees it on protected routes, so a missing value signals a
 * programmer error (e.g. use on an unprotected/`@Public` route).
 */
export const currentUserFactory = (
  _data: unknown,
  ctx: ExecutionContext,
): string => {
  const request = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
  const userId = request.user?.id;
  if (!userId) {
    throw new UnauthorizedException();
  }
  return userId;
};

export const CurrentUser = createParamDecorator(currentUserFactory);
