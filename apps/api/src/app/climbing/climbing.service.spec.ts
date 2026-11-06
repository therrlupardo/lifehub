import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Discipline, PrismaService, SessionFormat } from '@lifehub/database';
import { ClimbingService } from './climbing.service';

describe('ClimbingService.createSession', () => {
  it('creates a histogram session when grades belong to the scale', async () => {
    const gradeScaleFindFirst = jest.fn().mockResolvedValue({
      id: 'scaleA',
      grades: [{ id: 'g1' }, { id: 'g2' }],
    });
    const create = jest.fn().mockResolvedValue({ id: 'sess1' });
    const prisma = {
      gradeScale: { findFirst: gradeScaleFindFirst },
      climbingSession: { create },
    } as unknown as PrismaService;
    const service = new ClimbingService(prisma);

    const result = await service.createSession('u1', {
      date: '2026-05-01T18:30:00+02:00',
      format: SessionFormat.HISTOGRAM,
      blocks: [
        {
          discipline: Discipline.BOULDER,
          scaleId: 'scaleA',
          entries: [
            { gradeId: 'g1', count: 3 },
            { gradeId: null, count: 2 },
          ],
        },
      ],
    });

    expect(result).toEqual({ id: 'sess1' });
    expect(gradeScaleFindFirst).toHaveBeenCalledWith({
      where: { id: 'scaleA', userId: 'u1' },
      include: { grades: { select: { id: true } } },
    });
    const data = create.mock.calls[0][0].data;
    // The session date is passed through as a full Date, never stringified.
    expect(data.date).toEqual(new Date('2026-05-01T18:30:00+02:00'));
    expect(data.discipline).toBeNull();
    expect(data.blocks.create).toEqual([
      {
        discipline: Discipline.BOULDER,
        scaleId: 'scaleA',
        entries: {
          create: [
            { gradeId: 'g1', count: 3 },
            { gradeId: null, count: 2 },
          ],
        },
      },
    ]);
  });

  it('creates a combined session with one block per discipline (#67)', async () => {
    const gradeScaleFindFirst = jest
      .fn()
      .mockResolvedValueOnce({ id: 'scaleB', grades: [{ id: 'b1' }] })
      .mockResolvedValueOnce({ id: 'scaleR', grades: [{ id: 'r1' }] });
    const create = jest.fn().mockResolvedValue({ id: 'sess2' });
    const prisma = {
      gradeScale: { findFirst: gradeScaleFindFirst },
      climbingSession: { create },
    } as unknown as PrismaService;
    const service = new ClimbingService(prisma);

    await service.createSession('u1', {
      date: '2026-05-01T18:30:00+02:00',
      format: SessionFormat.HISTOGRAM,
      durationMin: 108,
      kcal: 720,
      blocks: [
        {
          discipline: Discipline.BOULDER,
          scaleId: 'scaleB',
          entries: [{ gradeId: 'b1', count: 9 }],
        },
        {
          discipline: Discipline.ROPE,
          scaleId: 'scaleR',
          entries: [{ gradeId: 'r1', count: 5 }],
        },
      ],
    });

    const data = create.mock.calls[0][0].data;
    expect(data.durationMin).toBe(108);
    expect(data.kcal).toBe(720);
    expect(
      data.blocks.create.map((b: { discipline: Discipline }) => b.discipline),
    ).toEqual([Discipline.BOULDER, Discipline.ROPE]);
  });

  it("rejects a rope entry graded on the boulder block's scale", async () => {
    const prisma = {
      gradeScale: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce({ id: 'scaleB', grades: [{ id: 'b1' }] })
          .mockResolvedValueOnce({ id: 'scaleR', grades: [{ id: 'r1' }] }),
      },
      climbingSession: { create: jest.fn() },
    } as unknown as PrismaService;
    const service = new ClimbingService(prisma);

    await expect(
      service.createSession('u1', {
        date: '2026-05-01T18:30:00+02:00',
        format: SessionFormat.HISTOGRAM,
        blocks: [
          {
            discipline: Discipline.BOULDER,
            scaleId: 'scaleB',
            entries: [{ gradeId: 'b1', count: 1 }],
          },
          {
            discipline: Discipline.ROPE,
            scaleId: 'scaleR',
            entries: [{ gradeId: 'b1', count: 1 }],
          },
        ],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects a graded entry that does not belong to the scale', async () => {
    const prisma = {
      gradeScale: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'scaleA', grades: [{ id: 'g1' }] }),
      },
      climbingSession: { create: jest.fn() },
    } as unknown as PrismaService;
    const service = new ClimbingService(prisma);

    await expect(
      service.createSession('u1', {
        date: '2026-05-01T18:30:00+02:00',
        format: SessionFormat.HISTOGRAM,
        blocks: [
          {
            discipline: Discipline.BOULDER,
            scaleId: 'scaleA',
            entries: [{ gradeId: 'foreign', count: 1 }],
          },
        ],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('throws NotFound when the scale is not owned by the user', async () => {
    const prisma = {
      gradeScale: { findFirst: jest.fn().mockResolvedValue(null) },
      climbingSession: { create: jest.fn() },
    } as unknown as PrismaService;
    const service = new ClimbingService(prisma);

    await expect(
      service.createSession('u1', {
        date: '2026-05-01T18:30:00+02:00',
        format: SessionFormat.HISTOGRAM,
        blocks: [
          {
            discipline: Discipline.BOULDER,
            scaleId: 'ghost',
            entries: [{ gradeId: 'g1', count: 1 }],
          },
        ],
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('creates a competition session without touching the scale check', async () => {
    const findFirst = jest.fn();
    const create = jest.fn().mockResolvedValue({ id: 'comp1' });
    const prisma = {
      gradeScale: { findFirst },
      climbingSession: { create },
    } as unknown as PrismaService;
    const service = new ClimbingService(prisma);

    const result = await service.createSession('u1', {
      date: '2026-05-01T18:30:00+02:00',
      format: SessionFormat.COMPETITION,
      compConfig: { zoneCount: 2, flashTracked: true, positionCount: 4 },
      competitionEntries: [
        { position: 1, zonesReached: 2, top: true, flash: false },
      ],
      name: 'MP 2026',
    });

    expect(result).toEqual({ id: 'comp1' });
    expect(findFirst).not.toHaveBeenCalled();
    expect(create.mock.calls[0][0].data.format).toBe(SessionFormat.COMPETITION);
    expect(create.mock.calls[0][0].data.name).toBe('MP 2026');
    expect(create.mock.calls[0][0].data.discipline).toBe(Discipline.BOULDER);
  });
});

describe('ClimbingService.updateSession', () => {
  const histogram = {
    date: '2026-05-02T19:00:00+02:00',
    format: SessionFormat.HISTOGRAM,
    notes: 'poprawione',
    blocks: [
      {
        discipline: Discipline.BOULDER,
        scaleId: 'scaleA',
        entries: [{ gradeId: 'g2', count: 4 }],
      },
    ],
  };

  function setup(owned: boolean) {
    const sessionFindFirst = jest
      .fn()
      .mockResolvedValue(owned ? { id: 'sess1' } : null);
    const blockDeleteMany = jest.fn().mockResolvedValue({ count: 1 });
    const entryDeleteMany = jest.fn().mockResolvedValue({ count: 0 });
    const update = jest.fn().mockResolvedValue({ id: 'sess1' });
    const transaction = jest.fn((write: (tx: unknown) => Promise<unknown>) =>
      write({
        sessionBlock: { deleteMany: blockDeleteMany },
        competitionEntry: { deleteMany: entryDeleteMany },
        climbingSession: { update },
      }),
    );
    const prisma = {
      climbingSession: { findFirst: sessionFindFirst },
      gradeScale: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'scaleA', grades: [{ id: 'g2' }] }),
      },
      $transaction: transaction,
    } as unknown as PrismaService;
    return {
      service: new ClimbingService(prisma),
      sessionFindFirst,
      blockDeleteMany,
      entryDeleteMany,
      update,
      transaction,
    };
  }

  it('replaces the content of an owned session in one transaction', async () => {
    const {
      service,
      sessionFindFirst,
      blockDeleteMany,
      entryDeleteMany,
      update,
    } = setup(true);

    const result = await service.updateSession('u1', 'sess1', histogram);

    expect(result).toEqual({ id: 'sess1' });
    expect(sessionFindFirst).toHaveBeenCalledWith({
      where: { id: 'sess1', userId: 'u1' },
      select: { id: true },
    });
    expect(blockDeleteMany).toHaveBeenCalledWith({
      where: { sessionId: 'sess1' },
    });
    expect(entryDeleteMany).toHaveBeenCalledWith({
      where: { sessionId: 'sess1' },
    });
    const { where, data } = update.mock.calls[0][0];
    expect(where).toEqual({ id: 'sess1' });
    expect(data.date).toEqual(new Date('2026-05-02T19:00:00+02:00'));
    expect(data.notes).toBe('poprawione');
    // Switching a competition back to a histogram clears its own fields.
    expect(data.name).toBeNull();
    expect(data.discipline).toBeNull();
    expect(data.blocks.create).toEqual([
      {
        discipline: Discipline.BOULDER,
        scaleId: 'scaleA',
        entries: { create: [{ gradeId: 'g2', count: 4 }] },
      },
    ]);
  });

  it("throws NotFound for another user's session without writing", async () => {
    const { service, transaction } = setup(false);

    await expect(
      service.updateSession('u2', 'sess1', histogram),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(transaction).not.toHaveBeenCalled();
  });

  it('rejects a grade outside the block scale before writing', async () => {
    const { service, transaction } = setup(true);

    await expect(
      service.updateSession('u1', 'sess1', {
        ...histogram,
        blocks: [
          {
            discipline: Discipline.BOULDER,
            scaleId: 'scaleA',
            entries: [{ gradeId: 'foreign', count: 1 }],
          },
        ],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(transaction).not.toHaveBeenCalled();
  });
});

describe('ClimbingService.deleteSession', () => {
  it('deletes an owned session', async () => {
    const deleteMany = jest.fn().mockResolvedValue({ count: 1 });
    const prisma = {
      climbingSession: { deleteMany },
    } as unknown as PrismaService;

    await new ClimbingService(prisma).deleteSession('u1', 'sess1');

    expect(deleteMany).toHaveBeenCalledWith({
      where: { id: 'sess1', userId: 'u1' },
    });
  });

  it("throws NotFound for another user's session", async () => {
    const prisma = {
      climbingSession: {
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    } as unknown as PrismaService;

    await expect(
      new ClimbingService(prisma).deleteSession('u2', 'sess1'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('ClimbingService.sessionStats', () => {
  it('counts sessions dated within the current calendar year', async () => {
    const count = jest.fn().mockResolvedValue(7);
    const prisma = {
      climbingSession: { count },
    } as unknown as PrismaService;
    const service = new ClimbingService(prisma);

    const result = await service.sessionStats('u1');

    expect(result).toEqual({ thisYear: 7 });
    const year = new Date().getFullYear();
    expect(count).toHaveBeenCalledWith({
      where: {
        userId: 'u1',
        date: { gte: new Date(year, 0, 1), lt: new Date(year + 1, 0, 1) },
      },
    });
  });
});

describe('ClimbingService.listSessions', () => {
  const buildService = (
    rows: unknown[],
    grades: unknown[] = [],
  ): { service: ClimbingService; findMany: jest.Mock } => {
    const findMany = jest.fn().mockResolvedValue(rows);
    const prisma = {
      climbingSession: { findMany },
      grade: { findMany: jest.fn().mockResolvedValue(grades) },
    } as unknown as PrismaService;
    return { service: new ClimbingService(prisma), findMany };
  };

  const boulderBlock = (entries: unknown[]) => ({
    discipline: 'BOULDER',
    scaleId: 'scaleA',
    scale: { name: 'Font' },
    entries,
  });

  const histogramRow = (over: Record<string, unknown> = {}) => ({
    id: 's1',
    date: new Date('2026-07-22T18:30:00+02:00'),
    discipline: null,
    format: SessionFormat.HISTOGRAM,
    durationMin: 90,
    kcal: 500,
    notes: 'nice',
    name: null,
    blocks: [
      boulderBlock([
        { gradeId: 'g2', count: 6 },
        { gradeId: 'g1', count: 4 },
        { gradeId: null, count: 1 },
      ]),
    ],
    competitionEntries: [],
    ...over,
  });

  // Full ladder for scaleA includes a rung ('6') with no ascents at all, to
  // verify the histogram still reports it with count 0.
  const grades = [
    { id: 'g1', rank: 1, label: '4', scaleId: 'scaleA' },
    { id: 'g2', rank: 2, label: '5', scaleId: 'scaleA' },
    { id: 'g3', rank: 3, label: '6', scaleId: 'scaleA' },
  ];

  it('enriches a session with total ascents, full-ladder histogram and scale name', async () => {
    const { service } = buildService([histogramRow()], grades);

    const page = await service.listSessions('u1');

    expect(page.nextCursor).toBeNull();
    const item = page.items[0];
    expect(item.disciplines).toEqual(['BOULDER']);
    expect(item.blocks).toHaveLength(1);
    expect(item.blocks[0].scaleName).toBe('Font');
    expect(item.blocks[0].totalAscents).toBe(11);
    expect(item.totalAscents).toBe(11); // 6 + 4 + 1
    // Ordered by rank, every rung present (0 for unused), "Specjalne" (NULL
    // grade) last, only because it has ascents.
    expect(item.blocks[0].histogram).toEqual([
      { label: '4', count: 4, special: false },
      { label: '5', count: 6, special: false },
      { label: '6', count: 0, special: false },
      { label: 'Specjalne', count: 1, special: true },
    ]);
    expect(item.competition).toBeNull();
    expect(item.notes).toBe('nice');
    expect(item.name).toBeNull();
  });

  it('omits the "Specjalne" bucket when it has no ascents', async () => {
    const row = histogramRow({
      blocks: [
        boulderBlock([
          { gradeId: 'g2', count: 6 },
          { gradeId: 'g1', count: 4 },
        ]),
      ],
    });
    const { service } = buildService([row], grades);

    const { items } = await service.listSessions('u1');

    expect(items[0].blocks[0].histogram).toEqual([
      { label: '4', count: 4, special: false },
      { label: '5', count: 6, special: false },
      { label: '6', count: 0, special: false },
    ]);
  });

  it('summarises each block of a combined session separately (#67)', async () => {
    const row = histogramRow({
      blocks: [
        boulderBlock([{ gradeId: 'g1', count: 9 }]),
        {
          discipline: 'ROPE',
          scaleId: 'scaleR',
          scale: { name: 'Francuska' },
          entries: [
            { gradeId: 'r2', count: 3 },
            { gradeId: null, count: 2 },
          ],
        },
      ],
    });
    const ropeGrades = [
      { id: 'r1', rank: 1, label: '6a', scaleId: 'scaleR' },
      { id: 'r2', rank: 2, label: '6b', scaleId: 'scaleR' },
    ];
    const { service } = buildService([row], [...grades, ...ropeGrades]);

    const { items } = await service.listSessions('u1');

    expect(items[0].disciplines).toEqual(['BOULDER', 'ROPE']);
    expect(items[0].totalAscents).toBe(14);
    expect(items[0].blocks.map((b) => [b.scaleName, b.totalAscents])).toEqual([
      ['Font', 9],
      ['Francuska', 5],
    ]);
    expect(items[0].blocks[1].histogram).toEqual([
      { label: '6a', count: 0, special: false },
      { label: '6b', count: 3, special: false },
      { label: 'Specjalne', count: 2, special: true },
    ]);
  });

  it('counts competition tops as ascents and yields no blocks', async () => {
    const compRow = histogramRow({
      id: 'c1',
      format: SessionFormat.COMPETITION,
      discipline: 'BOULDER',
      blocks: [],
      name: 'MP 2026',
      compConfig: { zoneCount: 1, flashTracked: false, positionCount: 3 },
      competitionEntries: [
        { position: 1, zonesReached: 1, top: true, flash: false },
        { position: 2, zonesReached: 1, top: false, flash: false },
        { position: 3, zonesReached: 1, top: true, flash: false },
      ],
    });
    const { service } = buildService([compRow]);

    const { items } = await service.listSessions('u1');

    expect(items[0].disciplines).toEqual(['BOULDER']);
    expect(items[0].blocks).toEqual([]);
    // Format + per-route results feed the history route map and list.
    expect(items[0].competition).toEqual({
      config: { zoneCount: 1, flashTracked: false, positionCount: 3 },
      entries: [
        { position: 1, zonesReached: 1, top: true, flash: false },
        { position: 2, zonesReached: 1, top: false, flash: false },
        { position: 3, zonesReached: 1, top: true, flash: false },
      ],
    });
    expect(items[0].totalAscents).toBe(2); // two tops
    expect(items[0].name).toBe('MP 2026');
  });

  it('sets nextCursor to the last id when another page exists', async () => {
    // limit 1 → fetches 2 (take+1); more rows means a next page.
    const rows = [histogramRow({ id: 'a' }), histogramRow({ id: 'b' })];
    const { service, findMany } = buildService(rows, grades);

    const page = await service.listSessions('u1', { limit: 1 });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 2,
        orderBy: [{ date: 'desc' }, { id: 'desc' }],
      }),
    );
    expect(page.items).toHaveLength(1);
    expect(page.nextCursor).toBe('a');
  });

  it('applies the cursor with skip:1 on subsequent pages', async () => {
    const { service, findMany } = buildService([histogramRow()], grades);

    await service.listSessions('u1', { cursor: 'cur1', limit: 20 });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ cursor: { id: 'cur1' }, skip: 1 }),
    );
  });

  it('limits to Polish calendar days from…to inclusive (#95)', async () => {
    const { service, findMany } = buildService([], grades);

    await service.listSessions('u1', { from: '2026-03-01', to: '2026-03-31' });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: 'u1',
          date: {
            // 1.03 00:00 CET … 1.04 00:00 CEST (DST switched on 29.03).
            gte: new Date('2026-02-28T23:00:00Z'),
            lt: new Date('2026-03-31T22:00:00Z'),
          },
        },
      }),
    );
  });

  it('keeps one-sided bounds and combines the day filter with the cursor', async () => {
    const { service, findMany } = buildService([], grades);

    await service.listSessions('u1', { cursor: 'cur1', from: '2026-07-22' });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: 'u1',
          date: { gte: new Date('2026-07-21T22:00:00Z') },
        },
        orderBy: [{ date: 'desc' }, { id: 'desc' }],
        cursor: { id: 'cur1' },
        skip: 1,
      }),
    );
  });

  it('applies no date filter without from/to', async () => {
    const { service, findMany } = buildService([], grades);

    await service.listSessions('u1');

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'u1' } }),
    );
  });
});

describe('ClimbingService.gradeChart', () => {
  const MURALL = {
    id: 'murall',
    name: 'Murall',
    grades: [
      { rank: 1, label: '1' },
      { rank: 2, label: '2' },
    ],
  };
  const FONT = { id: 'font', name: 'Font', grades: [{ rank: 6, label: '6A' }] };

  function entry(scaleId: string, date: string, rank: number, count: number) {
    return {
      count,
      grade: { rank },
      block: { scaleId, session: { date: new Date(date) } },
    };
  }

  function serviceWith(entries: unknown[], scales: unknown[]) {
    const findEntries = jest.fn().mockResolvedValue(entries);
    const findScales = jest.fn().mockResolvedValue(scales);
    const prisma = {
      sessionEntry: { findMany: findEntries },
      gradeScale: { findMany: findScales },
    } as unknown as PrismaService;
    return { service: new ClimbingService(prisma), findEntries, findScales };
  }

  beforeEach(() => jest.useFakeTimers().setSystemTime(new Date('2026-06-30')));
  afterEach(() => jest.useRealTimers());

  it('charts graded histogram ascents of the requested scale', async () => {
    const { service, findEntries } = serviceWith(
      [
        entry('murall', '2026-04-10T18:00:00Z', 1, 3),
        entry('murall', '2026-06-10T18:00:00Z', 2, 1),
        entry('font', '2026-06-12T18:00:00Z', 6, 2),
      ],
      [MURALL, FONT],
    );

    const view = await service.gradeChart('u1', 'month', 'murall');

    expect(findEntries.mock.calls[0][0].where).toEqual({
      gradeId: { not: null },
      count: { gt: 0 },
      block: { session: { userId: 'u1', format: SessionFormat.HISTOGRAM } },
    });
    expect(view).toEqual({
      scales: [
        { id: 'murall', name: 'Murall' },
        { id: 'font', name: 'Font' },
      ],
      scaleId: 'murall',
      granularity: 'month',
      periods: ['2026-04', '2026-05', '2026-06'],
      series: [
        { rank: 1, label: '1', counts: [3, 0, 0] },
        { rank: 2, label: '2', counts: [0, 0, 1] },
      ],
    });
  });

  it('defaults to the scale with the most ascents in the last 90 days', async () => {
    const { service } = serviceWith(
      [
        entry('murall', '2025-01-10T18:00:00Z', 1, 50),
        entry('font', '2026-06-12T18:00:00Z', 6, 2),
        entry('murall', '2026-06-01T18:00:00Z', 1, 1),
      ],
      [MURALL, FONT],
    );

    expect((await service.gradeChart('u1', 'year')).scaleId).toBe('font');
  });

  it('falls back to the most recently used scale', async () => {
    const { service } = serviceWith(
      [
        entry('font', '2024-02-01T18:00:00Z', 6, 9),
        entry('murall', '2025-01-10T18:00:00Z', 1, 1),
      ],
      [MURALL, FONT],
    );

    expect((await service.gradeChart('u1', 'year')).scaleId).toBe('murall');
  });

  it('is empty without any graded ascents', async () => {
    const { service } = serviceWith([], []);

    expect(await service.gradeChart('u1', 'month')).toEqual({
      scales: [],
      scaleId: null,
      granularity: 'month',
      periods: [],
      series: [],
    });
  });

  it('rejects a scale the user does not own', async () => {
    const { service } = serviceWith([], []);

    await expect(service.gradeChart('u1', 'month', 'other')).rejects.toThrow(
      NotFoundException,
    );
  });
});
