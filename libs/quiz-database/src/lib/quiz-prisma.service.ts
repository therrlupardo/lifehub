import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';

/** Postgres schema owned by the `quiz` role; the quiz never reads `public`. */
const QUIZ_SCHEMA = 'quiz';

/**
 * Injectable Prisma client of the quiz (#138), separate from lifehub's
 * `PrismaService`.
 *
 * The connection string comes from `QUIZ_DATABASE_URL`. The pg driver adapter
 * does not honour `?schema=` in the URL, so the schema is passed to the adapter
 * explicitly — otherwise queries would target `public`, where the `quiz` role
 * has no rights.
 */
@Injectable()
export class QuizPrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(QuizPrismaService.name);

  constructor() {
    super({
      adapter: new PrismaPg(
        { connectionString: process.env['QUIZ_DATABASE_URL'] },
        { schema: QUIZ_SCHEMA },
      ),
    });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
    this.logger.log('Quiz Prisma connected');
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
    this.logger.log('Quiz Prisma disconnected');
  }
}
