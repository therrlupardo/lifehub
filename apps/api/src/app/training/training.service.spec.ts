import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService, TrainingType } from '@lifehub/database';
import { TrainingService } from './training.service';

describe('TrainingService.listExercises', () => {
  it('maps exercises to the API shape, without photos', async () => {
    const findMany = jest.fn().mockResolvedValue([
      {
        id: 'e1',
        name: 'Deska',
        description: 'Trzymaj deskę.',
        media: ['https://example.test/old.jpg'],
        helpUrl: null,
        bodyParts: ['core'],
        trainingTypes: ['strength'],
      },
    ]);
    const prisma = {
      exercise: { findMany },
    } as unknown as PrismaService;
    const service = new TrainingService(prisma);

    const result = await service.listExercises();

    expect(result).toEqual([
      {
        id: 'e1',
        name: 'Deska',
        description: 'Trzymaj deskę.',
        bodyParts: ['core'],
        trainingTypes: ['strength'],
        helpUrl: null,
      },
    ]);
    expect(findMany).toHaveBeenCalledWith({
      where: {},
      orderBy: { name: 'asc' },
    });
  });

  it('filters by body part and routine type in the query', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const prisma = { exercise: { findMany } } as unknown as PrismaService;

    await new TrainingService(prisma).listExercises({
      bodyPart: 'calves',
      type: 'stretching',
    });

    expect(findMany).toHaveBeenCalledWith({
      where: {
        bodyParts: { has: 'calves' },
        trainingTypes: { has: 'stretching' },
      },
      orderBy: { name: 'asc' },
    });
  });

  it('skips unknown tag keys instead of sending them', async () => {
    const findMany = jest.fn().mockResolvedValue([
      {
        id: 'e1',
        name: 'Deska',
        description: '',
        media: [],
        helpUrl: null,
        bodyParts: ['core', 'spleen'],
        trainingTypes: ['strength', 'yoga'],
      },
    ]);
    const prisma = { exercise: { findMany } } as unknown as PrismaService;

    const [exercise] = await new TrainingService(prisma).listExercises();

    expect(exercise.bodyParts).toEqual(['core']);
    expect(exercise.trainingTypes).toEqual(['strength']);
  });

  it('filters by name, ignoring case and diacritics', async () => {
    const exercise = (id: string, name: string) => ({
      id,
      name,
      description: '',
      media: [],
      helpUrl: null,
      bodyParts: [],
      trainingTypes: ['stretching'],
    });
    const prisma = {
      exercise: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            exercise('e1', 'Rozciąganie łydek'),
            exercise('e2', 'Plank'),
          ]),
      },
    } as unknown as PrismaService;

    const result = await new TrainingService(prisma).listExercises({
      search: 'LYDEK',
    });

    expect(result.map((e) => e.id)).toEqual(['e1']);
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
        helpUrl: null,
        bodyParts: ['hamstrings'],
        trainingTypes: ['stretching'],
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
              bodyParts: ['hamstrings'],
              trainingTypes: ['stretching'],
              helpUrl: null,
            },
          },
        ],
      },
    ]);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { archivedAt: null, OR: [{ userId: null }, { userId: 'u1' }] },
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
        where: {
          id: 'r1',
          archivedAt: null,
          OR: [{ userId: null }, { userId: 'u1' }],
        },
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
        where: {
          id: 'r1',
          archivedAt: null,
          OR: [{ userId: null }, { userId: 'u1' }],
        },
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
      plannedItemIds: ['i1', 'i2'],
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
    // The routine's current items are snapshotted as the session's plan.
    expect(create.mock.calls[0][0].data.plannedItemIds).toEqual(['i1', 'i2']);
    // The startedAt moment is passed through as a full Date, never stringified.
    expect(create.mock.calls[0][0].data.startedAt).toEqual(
      new Date('2026-08-02T18:30:00+02:00'),
    );
    expect(routineFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'r1',
          archivedAt: null,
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
      plannedItemIds: ['i1', 'i2'],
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
    plannedItemIds: ['i1', 'i2'],
    notes: null,
  });

  it('recomputes complete=true once every item is checked off', async () => {
    const findFirst = jest.fn().mockResolvedValue(existingSession());
    const update = jest.fn().mockResolvedValue({
      id: 's1',
      routineId: 'r1',
      startedAt: new Date('2026-08-02T18:30:00+02:00'),
      itemsDone: ['i1', 'i2'],
      plannedItemIds: ['i1', 'i2'],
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
      plannedItemIds: ['i1', 'i2'],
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
        plannedItemIds: ['i1'],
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

describe('TrainingService.createExercise / updateExercise', () => {
  const row = {
    id: 'e9',
    name: 'Wall angel',
    description: '',
    media: [],
    helpUrl: null,
    bodyParts: [],
    trainingTypes: ['strength'],
  };

  it('creates a custom exercise with trimmed fields, its tags and no media', async () => {
    const create = jest.fn().mockResolvedValue(row);
    const prisma = { exercise: { create } } as unknown as PrismaService;

    const result = await new TrainingService(prisma).createExercise({
      name: '  Wall angel ',
      helpUrl: '  ',
      trainingTypes: ['strength'],
    });

    expect(create).toHaveBeenCalledWith({
      data: {
        name: 'Wall angel',
        description: '',
        media: [],
        helpUrl: null,
        trainingTypes: ['strength'],
        bodyParts: [],
      },
    });
    expect(result).toEqual({
      id: 'e9',
      name: 'Wall angel',
      description: '',
      helpUrl: null,
      bodyParts: [],
      trainingTypes: ['strength'],
    });
  });

  it('patches only the sent fields; a blank help link clears it', async () => {
    const update = jest.fn().mockResolvedValue(row);
    const prisma = {
      exercise: { findUnique: jest.fn().mockResolvedValue(row), update },
    } as unknown as PrismaService;

    await new TrainingService(prisma).updateExercise('e9', { helpUrl: '' });

    expect(update).toHaveBeenCalledWith({
      where: { id: 'e9' },
      data: { helpUrl: null },
    });
  });

  it('patches the tags when sent', async () => {
    const update = jest.fn().mockResolvedValue(row);
    const prisma = {
      exercise: { findUnique: jest.fn().mockResolvedValue(row), update },
    } as unknown as PrismaService;

    await new TrainingService(prisma).updateExercise('e9', {
      bodyParts: ['back'],
      trainingTypes: ['strength', 'hangboard'],
    });

    expect(update).toHaveBeenCalledWith({
      where: { id: 'e9' },
      data: { bodyParts: ['back'], trainingTypes: ['strength', 'hangboard'] },
    });
  });

  it('throws NotFound for an unknown exercise', async () => {
    const prisma = {
      exercise: { findUnique: jest.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;

    await expect(
      new TrainingService(prisma).updateExercise('ghost', { name: 'x' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('TrainingService routine editing', () => {
  const timedItem = (over: Record<string, unknown> = {}) => ({
    exerciseId: 'e1',
    sets: 2,
    durationS: 45,
    reps: null,
    restS: 20,
    loadKg: null,
    ...over,
  });

  /** A Prisma stand-in whose interactive transaction runs on itself. */
  function prismaWith(parts: Record<string, unknown>) {
    const prisma: Record<string, unknown> = {
      exercise: {
        findMany: jest.fn().mockResolvedValue([{ id: 'e1' }, { id: 'e2' }]),
      },
      ...parts,
    };
    prisma['$transaction'] = jest.fn((work: unknown) =>
      typeof work === 'function'
        ? (work as (client: unknown) => unknown)(prisma)
        : Promise.all(work as unknown[]),
    );
    return prisma as unknown as PrismaService;
  }

  it('creates a routine owned by the user with ordered items', async () => {
    const create = jest.fn().mockResolvedValue(routineRow());
    const prisma = prismaWith({ routine: { create } });

    await new TrainingService(prisma).createRoutine('u1', {
      name: ' Evening stretch ',
      type: 'stretching',
      items: [timedItem(), timedItem({ exerciseId: 'e2' })],
    });

    const data = create.mock.calls[0][0].data;
    expect(data.userId).toBe('u1');
    expect(data.name).toBe('Evening stretch');
    expect(
      data.items.create.map((item: { order: number }) => item.order),
    ).toEqual([0, 1]);
  });

  it('rejects an unknown exercise', async () => {
    const prisma = prismaWith({ routine: { create: jest.fn() } });

    await expect(
      new TrainingService(prisma).createRoutine('u1', {
        name: 'X',
        type: 'strength',
        items: [timedItem({ exerciseId: 'ghost' })],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('keeps sent item ids in place, creates new ones and deletes the rest', async () => {
    const routineItem = {
      deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      create: jest.fn().mockResolvedValue({}),
      update: jest.fn().mockResolvedValue({}),
    };
    const routine = {
      findFirst: jest
        .fn()
        .mockResolvedValue({ items: [{ id: 'i1' }, { id: 'i2' }] }),
      update: jest.fn().mockResolvedValue(routineRow()),
    };
    const prisma = prismaWith({ routine, routineItem });

    await new TrainingService(prisma).replaceRoutine('u1', 'r1', {
      name: 'Renamed',
      type: 'stretching',
      items: [timedItem({ exerciseId: 'e2' }), timedItem({ id: 'i2' })],
    });

    expect(routineItem.deleteMany).toHaveBeenCalledWith({
      where: { routineId: 'r1', id: { notIn: ['i2'] } },
    });
    expect(routineItem.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        routineId: 'r1',
        exerciseId: 'e2',
        order: 0,
      }),
    });
    expect(routineItem.update).toHaveBeenCalledWith({
      where: { id: 'i2' },
      data: expect.objectContaining({ order: 1 }),
    });
    expect(routine.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'r1' },
        data: { name: 'Renamed', type: 'stretching' },
      }),
    );
  });

  it('rejects an item id from another routine', async () => {
    const routine = {
      findFirst: jest.fn().mockResolvedValue({ items: [{ id: 'i1' }] }),
    };
    const prisma = prismaWith({ routine });

    await expect(
      new TrainingService(prisma).replaceRoutine('u1', 'r1', {
        name: 'X',
        type: 'stretching',
        items: [timedItem({ id: 'foreign' })],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('throws NotFound when replacing a routine that is not visible', async () => {
    const prisma = prismaWith({
      routine: { findFirst: jest.fn().mockResolvedValue(null) },
    });

    await expect(
      new TrainingService(prisma).replaceRoutine('u1', 'ghost', {
        name: 'X',
        type: 'stretching',
        items: [timedItem()],
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('hard-deletes a routine without sessions', async () => {
    const routine = {
      findFirst: jest.fn().mockResolvedValue({ _count: { sessions: 0 } }),
      delete: jest.fn().mockResolvedValue({}),
      update: jest.fn(),
    };
    const prisma = prismaWith({ routine });

    await new TrainingService(prisma).deleteRoutine('u1', 'r1');

    expect(routine.delete).toHaveBeenCalledWith({ where: { id: 'r1' } });
    expect(routine.update).not.toHaveBeenCalled();
  });

  it('archives a routine with sessions and drops its reminders', async () => {
    const routine = {
      findFirst: jest.fn().mockResolvedValue({ _count: { sessions: 3 } }),
      delete: jest.fn(),
      update: jest.fn().mockResolvedValue({}),
    };
    const notificationRule = { deleteMany: jest.fn().mockResolvedValue({}) };
    const prisma = prismaWith({ routine, notificationRule });

    await new TrainingService(prisma).deleteRoutine('u1', 'r1');

    expect(routine.delete).not.toHaveBeenCalled();
    expect(routine.update).toHaveBeenCalledWith({
      where: { id: 'r1' },
      data: { archivedAt: expect.any(Date) },
    });
    expect(notificationRule.deleteMany).toHaveBeenCalledWith({
      where: { routineId: 'r1' },
    });
  });
});
