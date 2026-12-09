import { Module } from '@nestjs/common';
import { QuizDatabaseModule } from '@lifehub/quiz-database';
import { AppController } from './app.controller';
import { QuizzesModule } from './quizzes/quizzes.module';

@Module({
  imports: [QuizDatabaseModule, QuizzesModule],
  controllers: [AppController],
})
export class AppModule {}
