import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthenticatedRequest } from './authenticated-request';
import { AuthService, SESSION_COOKIE } from './auth.service';
import { IS_PUBLIC_KEY } from './public.decorator';

/**
 * Global guard: every route requires a valid session cookie unless the handler
 * (or its controller) is marked {@link Public}. A missing or invalid session is
 * a 401 (not Nest's default 403), so the client can tell "signed out" apart
 * from "not allowed" (#93).
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly auth: AuthService,
    private readonly reflector: Reflector,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = request.cookies?.[SESSION_COOKIE] as string | undefined;
    const payload = this.auth.verifyToken(token);
    if (!payload) {
      throw new UnauthorizedException('No valid session');
    }
    request.user = { id: payload.sub };
    return true;
  }
}
