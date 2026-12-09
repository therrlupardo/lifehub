import { Controller, Get, Param } from '@nestjs/common';
import type { QuizDto } from '@lifehub/quiz-contract';
import { QuizzesService } from './quizzes.service';

/** Read-only, unauthenticated: the host screen loads the whole quiz once. */
@Controller('quizzes')
export class QuizzesController {
  constructor(private readonly quizzesService: QuizzesService) {}

  @Get(':slug')
  getQuiz(@Param('slug') slug: string): Promise<QuizDto> {
    return this.quizzesService.getQuiz(slug);
  }
}
