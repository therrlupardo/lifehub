import { NotFoundException } from '@nestjs/common';
import { PrismaService, TrainingType } from '@lifehub/database';
import { TrainingService } from './training.service';

describe('TrainingService.listExercises', () => {
  it('maps exercises to the API shape', async () => {
    const findMany = jest
      .fn()
      .mockResolvedValue([
        { id: 'e1', name: 'Plank', description: 'Hold a plank.', media: [] },
      ]);
    const prisma = {
      exercise: { findMany },
    } as unknown as PrismaService;
    const service = new TrainingService(prisma);

    const result = await service.listExercises();

    expect(result).toEqual([
      { id: 'e1', name: 'Plank', description: 'Hold a plank.', media: [] },
    ]);
    expect(findMany).toHaveBeenCalledWith({ orderBy: { name: 'asc' } });
  });
});

const routineRow = () => ({
  id: 'r1',
  name: 'Evening stretch',
  type: TrainingType.stretching,
  items: [
    {
      id: 'i1',
      order: 0,
      sets: 2,
      durationS: 45,
      reps: null,
      restS: 20,
      loadKg: null,
      exercise: {
        id: 'e1',
        name: 'Hamstring stretch',
        description: 'Stretch it.',
        media: [],
      },
    },
  ],
});

describe('TrainingService.listRoutines', () => {
  it('enriches routines with their ordered, exercise-enriched items', async () => {
    const findMany = jest.fn().mockResolvedValue([routineRow()]);
    const prisma = { routine: { findMany } } as unknown as PrismaService;
    const service = new TrainingService(prisma);

    const result = await service.listRoutines('u1');

    expect(result).toEqual([
      {
        id: 'r1',
        name: 'Evening stretch',
        type: TrainingType.stretching,
        items: [
          {
            id: 'i1',
            order: 0,
            sets: 2,
            durationS: 45,
            reps: null,
            restS: 20,
            loadKg: null,
            exercise: {
              id: 'e1',
              name: 'Hamstring stretch',
              description: 'Stretch it.',
              media: [],
            },
          },
        ],
      },
    ]);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { OR: [{ userId: null }, { userId: 'u1' }] },
      }),
    );
  });
});

describe('TrainingService.getRoutine', () => {
  it('returns the enriched routine when owned by the user', async () => {
    const findFirst = jest.fn().mockResolvedValue(routineRow());
    const prisma = { routine: { findFirst } } as unknown as PrismaService;
    const service = new TrainingService(prisma);

    const result = await service.getRoutine('u1', 'r1');

    expect(result.id).toBe('r1');
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'r1', OR: [{ userId: null }, { userId: 'u1' }] },
      }),
    );
  });

  it('returns a shared (null-userId) routine by id', async () => {
    // A real DB would only return this row for `findFirst` because the
    // `OR: [{ userId: null }, ...]` clause matches it — assert the service
    // queries with a clause that admits a null-userId routine, and that a
    // routine with userId: null still maps to a DTO successfully.
    const findFirst = jest
      .fn()
      .mockResolvedValue({ ...routineRow(), userId: null });
    const prisma = { routine: { findFirst } } as unknown as PrismaService;
    const service = new TrainingService(prisma);

    const result = await service.getRoutine('u1', 'r1');

    expect(result.id).toBe('r1');
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'r1', OR: [{ userId: null }, { userId: 'u1' }] },
      }),
    );
  });

  it('throws NotFound when the routine is neither shared nor owned by the user', async () => {
    const prisma = {
      routine: { findFirst: jest.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;
    const service = new TrainingService(prisma);

    await expect(service.getRoutine('u1', 'ghost')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});

describe('TrainingService.createSession', () => {
  it('creates a session with empty itemsDone, incomplete by default', async () => {
    const routineFindFirst = jest
      .fn()
      .mockResolvedValue({ items: [{ id: 'i1' }, { id: 'i2' }] });
    const create = jest.fn().mockResolvedValue({
      id: 's1',
      routineId: 'r1',
      startedAt: new Date('2026-08-02T18:30:00+02:00'),
      itemsDone: [],
      notes: null,
    });
    const prisma = {
      routine: { findFirst: routineFindFirst },
      trainingSession: { create },
    } as unknown as PrismaService;
    const service = new TrainingService(prisma);

    const result = await service.createSession('u1', {
      routineId: 'r1',
      startedAt: '2026-08-02T18:30:00+02:00',
    });

    expect(result.complete).toBe(false);
    expect(result.itemsDone).toEqual([]);
    expect(result.notes).toBeNull();
    // The startedAt moment is passed through as a full Date, never stringified.
    expect(create.mock.calls[0][0].data.startedAt).toEqual(
      new Date('2026-08-02T18:30:00+02:00'),
    );
    expect(routineFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'r1',
          OR: [{ userId: null }, { userId: 'u1' }],
        },
      }),
    );
  });

  it('starts a session from a shared (null-userId) routine, owned by the current user', async () => {
    const routineFindFirst = jest
      .fn()
      .mockResolvedValue({ items: [{ id: 'i1' }] });
    const create = jest.fn().mockResolvedValue({
      id: 's2',
      routineId: 'shared-routine',
      startedAt: new Date('2026-08-02T18:30:00+02:00'),
      itemsDone: [],
      notes: null,
    });
    const prisma = {
      routine: { findFirst: routineFindFirst },
      trainingSession: { create },
    } as unknown as PrismaService;
    const service = new TrainingService(prisma);

    const result = await service.createSession('u1', {
      routineId: 'shared-routine',
      startedAt: '2026-08-02T18:30:00+02:00',
    });

    expect(result.id).toBe('s2');
    // The session itself is always owned by the current runtime user, even
    // though the routine it was started from is a shared template.
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ userId: 'u1' }),
      }),
    );
  });

  it('throws NotFound when the routine is neither shared nor owned by the user', async () => {
    const prisma = {
      routine: { findFirst: jest.fn().mockResolvedValue(null) },
      trainingSession: { create: jest.fn() },
    } as unknown as PrismaService;
    const service = new TrainingService(prisma);

    await expect(
      service.createSession('u1', {
        routineId: 'ghost',
        startedAt: '2026-08-02T18:30:00+02:00',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('TrainingService.updateSession', () => {
  const existingSession = () => ({
    id: 's1',
    userId: 'u1',
    routineId: 'r1',
    startedAt: new Date('2026-08-02T18:30:00+02:00'),
    itemsDone: [],
    notes: null,
    routine: { items: [{ id: 'i1' }, { id: 'i2' }] },
  });

  it('recomputes complete=true once every item is checked off', async () => {
    const findFirst = jest.fn().mockResolvedValue(existingSession());
    const update = jest.fn().mockResolvedValue({
      id: 's1',
      routineId: 'r1',
      startedAt: new Date('2026-08-02T18:30:00+02:00'),
      itemsDone: ['i1', 'i2'],
      notes: null,
    });
    const prisma = {
      trainingSession: { findFirst, update },
    } as unknown as PrismaService;
    const service = new TrainingService(prisma);

    const result = await service.updateSession('u1', 's1', {
      itemsDone: ['i1', 'i2'],
    });

    expect(result.complete).toBe(true);
    expect(update).toHaveBeenCalledWith({
      where: { id: 's1' },
      data: { itemsDone: ['i1', 'i2'] },
    });
  });

  it('stays incomplete when only some items are checked off', async () => {
    const findFirst = jest.fn().mockResolvedValue(existingSession());
    const update = jest.fn().mockResolvedValue({
      id: 's1',
      routineId: 'r1',
      startedAt: new Date('2026-08-02T18:30:00+02:00'),
      itemsDone: ['i1'],
      notes: null,
    });
    const prisma = {
      trainingSession: { findFirst, update },
    } as unknown as PrismaService;
    const service = new TrainingService(prisma);

    const result = await service.updateSession('u1', 's1', {
      itemsDone: ['i1'],
    });

    expect(result.complete).toBe(false);
  });

  it('throws NotFound when the session is not owned by the user', async () => {
    const prisma = {
      trainingSession: { findFirst: jest.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;
    const service = new TrainingService(prisma);

    await expect(
      service.updateSession('u1', 'ghost', { notes: 'x' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('TrainingService.listSessions', () => {
  it('applies routineId and date-range filters, newest first', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const prisma = {
      trainingSession: { findMany },
    } as unknown as PrismaService;
    const service = new TrainingService(prisma);
    const from = new Date('2026-08-01T00:00:00+02:00');
    const to = new Date('2026-08-31T00:00:00+02:00');

    await service.listSessions('u1', { routineId: 'r1', from, to });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: 'u1',
          routineId: 'r1',
          startedAt: { gte: from, lte: to },
        },
        orderBy: { startedAt: 'desc' },
      }),
    );
  });

  it('maps rows to session DTOs with derived complete', async () => {
    const findMany = jest.fn().mockResolvedValue([
      {
        id: 's1',
        routineId: 'r1',
        startedAt: new Date('2026-08-02T18:30:00+02:00'),
        itemsDone: ['i1'],
        notes: 'ok',
        routine: { items: [{ id: 'i1' }] },
      },
    ]);
    const prisma = {
      trainingSession: { findMany },
    } as unknown as PrismaService;
    const service = new TrainingService(prisma);

    const result = await service.listSessions('u1');

    expect(result).toEqual([
      {
        id: 's1',
        routineId: 'r1',
        startedAt: '2026-08-02T16:30:00.000Z',
        itemsDone: ['i1'],
        notes: 'ok',
        complete: true,
      },
    ]);
  });
});
