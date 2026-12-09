import { QuizPrismaService } from './quiz-prisma.service';

describe('QuizPrismaService', () => {
  const originalUrl = process.env['QUIZ_DATABASE_URL'];

  beforeAll(() => {
    process.env['QUIZ_DATABASE_URL'] =
      'postgresql://quiz:quiz@localhost:5432/test?schema=quiz';
  });

  afterAll(() => {
    if (originalUrl === undefined) {
      delete process.env['QUIZ_DATABASE_URL'];
    } else {
      process.env['QUIZ_DATABASE_URL'] = originalUrl;
    }
  });

  it('connects on module init and disconnects on destroy', async () => {
    const service = new QuizPrismaService();
    const connect = jest
      .spyOn(service, '$connect')
      .mockResolvedValue(undefined);
    const disconnect = jest
      .spyOn(service, '$disconnect')
      .mockResolvedValue(undefined);

    await service.onModuleInit();
    await service.onModuleDestroy();

    expect(connect).toHaveBeenCalledTimes(1);
    expect(disconnect).toHaveBeenCalledTimes(1);
  });
});
