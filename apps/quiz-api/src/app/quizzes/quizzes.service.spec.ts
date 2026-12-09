import { NotFoundException } from '@nestjs/common';
import type { QuizPrismaService } from '@lifehub/quiz-database';
import { QuizzesService } from './quizzes.service';

// Fikcyjny quiz — prawdziwe pytania nie trafiają do publicznego repo (#138).

let questionCounter = 0;

function entry(
  sectionNumber: number,
  sectionName: string,
  position: number,
  type: string,
  content: unknown,
  imageRoles: string[] = [],
) {
  questionCounter += 1;
  const questionId = `question-${questionCounter}`;
  return {
    quizId: 'quiz-1',
    questionId,
    sectionNumber,
    sectionName,
    position,
    question: {
      id: questionId,
      type,
      prompt: `Polecenie ${sectionNumber}.${position}`,
      scoring: '1 pkt',
      points: 1,
      difficulty: null,
      asOf: null,
      notes: null,
      content,
      createdAt: new Date(),
      updatedAt: new Date(),
      images: imageRoles.map((role) => ({ role })),
    },
  };
}

function fictionalQuiz(
  questions: ReturnType<typeof entry>[],
  date: Date | null = new Date('2026-12-24T00:00:00.000Z'),
) {
  return {
    id: 'quiz-1',
    slug: 'testowy-wieczor',
    title: 'Testowy wieczór',
    date,
    eyebrow: 'Quiz próbny',
    createdAt: new Date(),
    questions,
  };
}

function serviceReturning(
  quiz: ReturnType<typeof fictionalQuiz> | null,
  image: { mimeType: string; data: Uint8Array } | null = null,
) {
  const findUnique = jest.fn().mockResolvedValue(quiz);
  const findImage = jest.fn().mockResolvedValue(image);
  const prisma = {
    quiz: { findUnique },
    questionImage: { findUnique: findImage },
  } as unknown as QuizPrismaService;
  return { service: new QuizzesService(prisma), findUnique, findImage };
}

describe('QuizzesService', () => {
  it('orders sections by number and questions by position', async () => {
    const { service, findUnique } = serviceReturning(
      fictionalQuiz([
        entry(2, 'Liga Wymyślona', 2, 'otwarte', { answer: 'Drugie' }),
        entry(1, 'Rozgrzewka', 2, 'kim-jestem', { answer: 'Jan Fikcyjny' }),
        entry(2, 'Liga Wymyślona', 1, 'otwarte', { answer: 'Pierwsze' }),
        entry(1, 'Rozgrzewka', 1, 'abc', {
          options: ['1', '2', '3'],
          correctIndex: 0,
        }),
      ]),
    );

    const quiz = await service.getQuiz('testowy-wieczor');

    expect(findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { slug: 'testowy-wieczor' } }),
    );
    expect(quiz).toMatchObject({
      slug: 'testowy-wieczor',
      title: 'Testowy wieczór',
      date: '2026-12-24',
      eyebrow: 'Quiz próbny',
    });
    expect(
      quiz.sections.map((section) => ({
        number: section.number,
        name: section.name,
        prompts: section.questions.map((question) => question.prompt),
      })),
    ).toEqual([
      {
        number: 1,
        name: 'Rozgrzewka',
        prompts: ['Polecenie 1.1', 'Polecenie 1.2'],
      },
      {
        number: 2,
        name: 'Liga Wymyślona',
        prompts: ['Polecenie 2.1', 'Polecenie 2.2'],
      },
    ]);
  });

  it('returns valid content as the typed question', async () => {
    const { service } = serviceReturning(
      fictionalQuiz([
        entry(1, 'Rozgrzewka', 1, 'kim-jestem', { answer: 'Jan Fikcyjny' }),
      ]),
    );

    const quiz = await service.getQuiz('testowy-wieczor');

    expect(quiz.sections[0].questions[0]).toEqual({
      id: expect.any(String),
      prompt: 'Polecenie 1.1',
      scoring: '1 pkt',
      points: 1,
      type: 'kim-jestem',
      content: { answer: 'Jan Fikcyjny' },
    });
  });

  it('links the question and answer images the question has', async () => {
    const { service } = serviceReturning(
      fictionalQuiz([
        entry(1, 'Rozgrzewka', 1, 'kim-jestem', { answer: 'A' }, [
          'question',
          'answer',
        ]),
        entry(1, 'Rozgrzewka', 2, 'otwarte', { answer: 'B' }, ['question']),
      ]),
    );

    const [both, questionOnly] = (await service.getQuiz('testowy-wieczor'))
      .sections[0].questions;

    expect(both).toMatchObject({
      image: `/api/questions/${both.id}/images/question`,
      answerImage: `/api/questions/${both.id}/images/answer`,
    });
    expect(questionOnly.image).toBe(
      `/api/questions/${questionOnly.id}/images/question`,
    );
    expect(questionOnly).not.toHaveProperty('answerImage');
  });

  it('returns the stored image and 404 when there is none', async () => {
    const stored = { mimeType: 'image/webp', data: new Uint8Array([1, 2]) };
    const { service, findImage } = serviceReturning(null, stored);

    expect(await service.getQuestionImage('question-9', 'answer')).toBe(stored);
    expect(findImage).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          questionId_role: { questionId: 'question-9', role: 'answer' },
        },
      }),
    );
    await expect(
      serviceReturning(null).service.getQuestionImage('question-9', 'question'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('flags invalid content instead of failing the whole quiz', async () => {
    const { service } = serviceReturning(
      fictionalQuiz([
        entry(1, 'Rozgrzewka', 1, 'kim-jestem', { odpowiedz: 'Jan' }),
        entry(1, 'Rozgrzewka', 2, 'siatka', {}),
        entry(1, 'Rozgrzewka', 3, 'otwarte', { answer: 'Dobre' }),
      ]),
    );

    const [first, second, third] = (await service.getQuiz('testowy-wieczor'))
      .sections[0].questions;

    expect(first).toMatchObject({ type: 'kim-jestem', invalid: true });
    expect(first.invalid && first.errors.length).toBeGreaterThan(0);
    expect(second).toMatchObject({
      type: 'siatka',
      invalid: true,
      errors: ['type: nieznany typ pytania „siatka”'],
    });
    expect(third.invalid).toBeFalsy();
  });

  it('returns a null date when the quiz has none', async () => {
    const { service } = serviceReturning(fictionalQuiz([], null));

    expect(await service.getQuiz('testowy-wieczor')).toMatchObject({
      date: null,
      sections: [],
    });
  });

  it('throws 404 for an unknown slug', async () => {
    const { service } = serviceReturning(null);

    await expect(service.getQuiz('nie-ma')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
