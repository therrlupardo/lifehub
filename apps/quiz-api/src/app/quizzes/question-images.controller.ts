import {
  Controller,
  Get,
  Header,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  StreamableFile,
} from '@nestjs/common';
import { isQuestionImageRole } from '@lifehub/quiz-contract';
import { QuizzesService } from './quizzes.service';

/** Zdjęcia pytań dla ekranu prowadzącego — adresy podaje `GET /api/quizzes/:slug`. */
@Controller('questions/:questionId/images')
export class QuestionImagesController {
  constructor(private readonly quizzesService: QuizzesService) {}

  @Get(':role')
  // Zdjęcie zmienia się tylko nowym importem (nowe id pytania), więc przeglądarka może je trzymać.
  @Header('Cache-Control', 'public, max-age=86400')
  async getImage(
    @Param('questionId', ParseUUIDPipe) questionId: string,
    @Param('role') role: string,
  ): Promise<StreamableFile> {
    if (!isQuestionImageRole(role)) {
      throw new NotFoundException(`Nieznany rodzaj zdjęcia „${role}”`);
    }
    const image = await this.quizzesService.getQuestionImage(questionId, role);
    return new StreamableFile(image.data, { type: image.mimeType });
  }
}
