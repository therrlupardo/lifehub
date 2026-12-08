// Dev: load QUIZ_DATABASE_URL from the root .env. In prod the container's
// environment already provides it, so a missing file is harmless.
import 'dotenv/config';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app/app.module';

/** Dev port, beside lifehub's api on 3000; the container sets PORT=3000. */
const DEVELOPMENT_PORT = 3100;

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const globalPrefix = 'api';
  app.setGlobalPrefix(globalPrefix);
  const port = process.env.PORT || DEVELOPMENT_PORT;
  await app.listen(port);
  Logger.log(
    `Quiz API is running on: http://localhost:${port}/${globalPrefix}`,
  );
}

bootstrap();
