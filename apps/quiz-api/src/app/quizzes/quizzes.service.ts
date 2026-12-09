import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
  type QuestionDto,
  type QuestionImageRole,
  type QuizDto,
  type SectionDto,
  questionImageUrl,
  validateQuestionContent,
} from '@lifehub/quiz-contract';
import { type Prisma, QuizPrismaService } from '@lifehub/quiz-database';

const QUIZ_WITH_QUESTIONS = {
  include: {
    questions: {
      include: {
        // Same role zdjęć — bajty pobiera osobno przeglądarka (`getQuestionImage`).
        question: { include: { images: { select: { role: true } } } },
      },
    },
  },
} satisfies Prisma.QuizDefaultArgs;

type QuizWithQuestions = Prisma.QuizGetPayload<typeof QUIZ_WITH_QUESTIONS>;

type QuizEntry = QuizWithQuestions['questions'][number];

export interface QuestionImageFile {
  mimeType: string;
  data: Uint8Array;
}

/** Cały quiz jednym odczytem (#138): sekcje po numerze, pytania po pozycji. */
@Injectable()
export class QuizzesService {
  private readonly logger = new Logger(QuizzesService.name);

  constructor(private readonly prisma: QuizPrismaService) {}

  async getQuiz(slug: string): Promise<QuizDto> {
    const quiz = await this.prisma.quiz.findUnique({
      where: { slug },
      ...QUIZ_WITH_QUESTIONS,
    });
    if (!quiz) {
      throw new NotFoundException(`Nie ma quizu „${slug}”`);
    }
    return {
      slug: quiz.slug,
      title: quiz.title,
      date: quiz.date ? this.dayOfDateColumn(quiz.date) : null,
      eyebrow: quiz.eyebrow,
      sections: this.sectionsOf(quiz),
    };
  }

  async getQuestionImage(
    questionId: string,
    role: QuestionImageRole,
  ): Promise<QuestionImageFile> {
    const image = await this.prisma.questionImage.findUnique({
      where: { questionId_role: { questionId, role } },
      select: { mimeType: true, data: true },
    });
    if (!image) {
      throw new NotFoundException(
        `Pytanie ${questionId} nie ma zdjęcia „${role}”`,
      );
    }
    return image;
  }

  // region sections

  private sectionsOf(quiz: QuizWithQuestions): SectionDto[] {
    const entries = [...quiz.questions].sort(
      (first, second) =>
        first.sectionNumber - second.sectionNumber ||
        first.position - second.position,
    );
    const sections: SectionDto[] = [];
    for (const entry of entries) {
      let section = sections[sections.length - 1] as SectionDto | undefined;
      if (section?.number !== entry.sectionNumber) {
        section = {
          number: entry.sectionNumber,
          name: entry.sectionName,
          questions: [],
        };
        sections.push(section);
      } else if (section.name !== entry.sectionName) {
        this.logger.warn(
          `Quiz „${quiz.slug}”: sekcja ${section.number} ma różne nazwy ` +
            `(„${section.name}”, „${entry.sectionName}”) — pokazuję pierwszą`,
        );
      }
      section.questions.push(this.questionOf(quiz.slug, entry));
    }
    return sections;
  }

  // endregion

  // region questions

  /** Błędne dane typu nie blokują quizu — pytanie wraca oznaczone `invalid`. */
  private questionOf(slug: string, entry: QuizEntry): QuestionDto {
    const { question } = entry;
    const header = {
      id: question.id,
      prompt: question.prompt,
      scoring: question.scoring,
      points: question.points,
      ...this.imageUrlsOf(question.id, question.images),
    };
    const result = validateQuestionContent(question.type, question.content);
    if (result.valid) {
      return { ...header, ...result.value };
    }
    this.logger.warn(
      `Quiz „${slug}”: pytanie ${question.id} (${question.type}) ma błędne ` +
        `dane typu: ${result.errors.join('; ')}`,
    );
    return {
      ...header,
      type: question.type,
      invalid: true,
      errors: result.errors,
    };
  }

  private imageUrlsOf(
    questionId: string,
    images: { role: string }[],
  ): Pick<QuestionDto, 'image' | 'answerImage'> {
    const roles = new Set(images.map((image) => image.role));
    return {
      ...(roles.has('question') && {
        image: questionImageUrl(questionId, 'question'),
      }),
      ...(roles.has('answer') && {
        answerImage: questionImageUrl(questionId, 'answer'),
      }),
    };
  }

  // endregion

  /** The `YYYY-MM-DD` day a `@db.Date` column holds (UTC midnight). */
  private dayOfDateColumn(date: Date): string {
    return date.toISOString().slice(0, 10);
  }
}
