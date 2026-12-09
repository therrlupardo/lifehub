import { Module } from '@nestjs/common';
import { QuestionImagesController } from './question-images.controller';
import { QuizzesController } from './quizzes.controller';
import { QuizzesService } from './quizzes.service';

@Module({
  controllers: [QuizzesController, QuestionImagesController],
  providers: [QuizzesService],
})
export class QuizzesModule {}
