export * from './lib/database.module';
export * from './lib/prisma.service';
export * from './lib/day-plan-columns';

// Re-export the generated Prisma types (models, enums, `Prisma` namespace)
// so consumers can import them from `@lifehub/database`.
export * from './generated/prisma/client';
