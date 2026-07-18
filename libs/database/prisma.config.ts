import { config } from 'dotenv';
import { defineConfig } from 'prisma/config';

// Prisma CLI runs with cwd = libs/database; load the single root .env.
config({ path: '../../.env' });

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    // Used by the Prisma CLI for migrations. The runtime connection is
    // provided to PrismaClient via the driver adapter in PrismaService.
    url: process.env.DATABASE_URL ?? '',
  },
});
