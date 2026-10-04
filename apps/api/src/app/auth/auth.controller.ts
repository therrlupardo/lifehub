import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthService, SESSION_COOKIE } from './auth.service';
import { LoginThrottlerGuard } from './login-throttle';
import { Public } from './public.decorator';

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env['NODE_ENV'] === 'production',
    maxAge: THIRTY_DAYS_MS,
    path: '/',
  };
}

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /**
   * Exchange the password for a long-lived session cookie. Rate-limited per
   * client IP (see login-throttle.ts) since the app is publicly reachable.
   */
  @Public()
  @UseGuards(LoginThrottlerGuard)
  @Post('login')
  @HttpCode(200)
  login(
    @Body('password') password: string,
    @Res({ passthrough: true }) res: Response,
  ): { authenticated: true } {
    if (!this.auth.validatePassword(password)) {
      throw new UnauthorizedException('Invalid password');
    }
    res.cookie(SESSION_COOKIE, this.auth.issueToken(), sessionCookieOptions());
    return { authenticated: true };
  }

  /** Clear the session cookie. */
  @Public()
  @Post('logout')
  @HttpCode(200)
  logout(@Res({ passthrough: true }) res: Response): { authenticated: false } {
    res.clearCookie(SESSION_COOKIE, { path: '/' });
    return { authenticated: false };
  }

  /** Report whether the caller currently holds a valid session. */
  @Public()
  @Get('session')
  session(@Req() req: Request): { authenticated: boolean } {
    const token = req.cookies?.[SESSION_COOKIE] as string | undefined;
    return { authenticated: this.auth.verifyToken(token) !== null };
  }
}
