import { Injectable } from '@nestjs/common';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import type { Request } from 'express';

/** Login attempts allowed per client IP within LOGIN_THROTTLE_TTL_MS. */
export const LOGIN_THROTTLE_LIMIT = 5;
export const LOGIN_THROTTLE_TTL_MS = 60_000;

/**
 * Express `trust proxy` value: trust hops from loopback and private ranges.
 * Request path is client → Cloudflare → cloudflared → nginx (web) → api, and
 * every hop after Cloudflare lives on the compose network (private IPs), so
 * Express walks X-Forwarded-For right-to-left past them to the first public
 * address — the real client.
 */
export const TRUSTED_PROXIES = ['loopback', 'linklocal', 'uniquelocal'];

/** Throttler storage/config. No global guard — only routes using LoginThrottlerGuard are limited. */
export function loginThrottlerModule() {
  return ThrottlerModule.forRoot([
    { ttl: LOGIN_THROTTLE_TTL_MS, limit: LOGIN_THROTTLE_LIMIT },
  ]);
}

/**
 * Rate-limits by the real client IP. Behind the quick tunnel, Cloudflare's edge
 * sets CF-Connecting-IP (overwriting any client-supplied value), so prefer it;
 * otherwise (LAN access via port 8080) use Express' proxy-aware `req.ip`.
 * A LAN client could forge CF-Connecting-IP to dodge the limit — accepted,
 * the LAN is trusted.
 */
@Injectable()
export class LoginThrottlerGuard extends ThrottlerGuard {
  protected override async getTracker(req: Request): Promise<string> {
    const cfIp = req.headers['cf-connecting-ip'];
    if (typeof cfIp === 'string' && cfIp.trim()) {
      return cfIp.trim();
    }
    return req.ip ?? req.socket.remoteAddress ?? 'unknown';
  }
}
