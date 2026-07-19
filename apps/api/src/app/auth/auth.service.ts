import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { timingSafeEqual } from 'node:crypto';
import { OwnerService } from '../user/owner.service';

/** Name of the httpOnly cookie that carries the session token. */
export const SESSION_COOKIE = 'lh_session';

/**
 * Single-user authentication: one password (from `APP_PASSWORD`) unlocks the
 * app; the session is a signed JWT carried in an httpOnly cookie. No user
 * store, no registration, no reset — by design (one user, self-hosted).
 */
@Injectable()
export class AuthService {
  constructor(
    private readonly jwt: JwtService,
    private readonly owner: OwnerService,
  ) {}

  /** Constant-time comparison of the supplied password against `APP_PASSWORD`. */
  validatePassword(password: string | undefined): boolean {
    const expected = process.env['APP_PASSWORD'] ?? '';
    if (!expected) {
      return false;
    }
    const supplied = Buffer.from(password ?? '', 'utf8');
    const target = Buffer.from(expected, 'utf8');
    // timingSafeEqual requires equal lengths; unequal length is a mismatch.
    if (supplied.length !== target.length) {
      return false;
    }
    return timingSafeEqual(supplied, target);
  }

  /** Issue a signed session token for the sole user. */
  issueToken(): string {
    return this.jwt.sign({ sub: this.owner.getOwnerId() });
  }

  /** Decoded payload when the token is present and its signature/expiry are valid, else `null`. */
  verifyToken(token: string | undefined): { sub: string } | null {
    if (!token) {
      return null;
    }
    try {
      const payload = this.jwt.verify(token) as { sub: string };
      return { sub: payload.sub };
    } catch {
      return null;
    }
  }
}
