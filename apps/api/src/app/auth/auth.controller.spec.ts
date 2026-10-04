import { INestApplication } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import {
  LOGIN_THROTTLE_LIMIT,
  TRUSTED_PROXIES,
  loginThrottlerModule,
} from './login-throttle';

describe('AuthController (login rate limit)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [loginThrottlerModule()],
      controllers: [AuthController],
      providers: [
        {
          provide: AuthService,
          useValue: {
            validatePassword: (p: string) => p === 'correct',
            issueToken: () => 'token',
            verifyToken: () => null,
          },
        },
      ],
    }).compile();
    const nest = moduleRef.createNestApplication<NestExpressApplication>();
    nest.set('trust proxy', TRUSTED_PROXIES);
    await nest.init();
    app = nest as unknown as INestApplication<App>;
  });

  afterEach(() => app.close());

  const login = (headers: Record<string, string> = {}) =>
    request(app.getHttpServer())
      .post('/auth/login')
      .set(headers)
      .send({ password: 'wrong' });

  it(`allows ${LOGIN_THROTTLE_LIMIT} login attempts, then returns 429`, async () => {
    for (let i = 0; i < LOGIN_THROTTLE_LIMIT; i++) {
      await login().expect(401);
    }
    await login().expect(429);
  });

  it('does not throttle other auth endpoints', async () => {
    for (let i = 0; i <= LOGIN_THROTTLE_LIMIT; i++) {
      await login();
    }
    for (let i = 0; i < LOGIN_THROTTLE_LIMIT * 2; i++) {
      await request(app.getHttpServer()).get('/auth/session').expect(200);
    }
  });

  it('tracks clients behind Cloudflare by CF-Connecting-IP', async () => {
    const alice = { 'CF-Connecting-IP': '203.0.113.1' };
    const bob = { 'CF-Connecting-IP': '203.0.113.2' };
    for (let i = 0; i < LOGIN_THROTTLE_LIMIT; i++) {
      await login(alice).expect(401);
    }
    await login(alice).expect(429);
    await login(bob).expect(401);
  });

  it('falls back to X-Forwarded-For set by the trusted nginx proxy', async () => {
    // supertest connects from loopback (trusted), so Express resolves req.ip
    // from X-Forwarded-For — as it does for nginx on the compose network.
    for (let i = 0; i < LOGIN_THROTTLE_LIMIT; i++) {
      await login({ 'X-Forwarded-For': '192.0.2.10' }).expect(401);
    }
    await login({ 'X-Forwarded-For': '192.0.2.10' }).expect(429);
    await login({ 'X-Forwarded-For': '192.0.2.11' }).expect(401);
  });
});
