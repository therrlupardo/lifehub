/**
 * This is not a production server yet!
 * This is only a minimal backend to get started.
 */

// Dev: load DATABASE_URL etc. from the root .env. In prod the container's
// environment already provides these, so a missing file is harmless.
import 'dotenv/config';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import { AppModule } from './app/app.module';
import { TRUSTED_PROXIES } from './app/auth/login-throttle';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // Behind nginx (+ cloudflared): resolve req.ip from X-Forwarded-For.
  app.set('trust proxy', TRUSTED_PROXIES);
  app.use(cookieParser());
  const globalPrefix = 'api';
  app.setGlobalPrefix(globalPrefix);
  const port = process.env.PORT || 3000;
  await app.listen(port);
  Logger.log(
    `🚀 Application is running on: http://localhost:${port}/${globalPrefix}`,
  );
}

bootstrap();
