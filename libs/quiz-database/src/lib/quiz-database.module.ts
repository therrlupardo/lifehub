import { Global, Module } from '@nestjs/common';
import { QuizPrismaService } from './quiz-prisma.service';

@Global()
@Module({
  providers: [QuizPrismaService],
  exports: [QuizPrismaService],
})
export class QuizDatabaseModule {}
