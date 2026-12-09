import { config } from 'dotenv';
import { defineConfig } from 'prisma/config';

// Prisma CLI runs with cwd = libs/quiz-database; load the single root .env.
config({ path: '../../.env' });

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    // Used by the Prisma CLI for migrations, which honours `?schema=quiz` in the
    // URL (the `_prisma_migrations` table lands in the `quiz` schema too). The
    // runtime connection goes through the driver adapter in QuizPrismaService.
    url: process.env.QUIZ_DATABASE_URL ?? '',
  },
});
