export * from './lib/quiz-database.module';
export * from './lib/quiz-prisma.service';

// Re-export the generated Prisma types (models, `Prisma` namespace) so
// consumers can import them from `@lifehub/quiz-database`.
export * from './generated/prisma/client';
