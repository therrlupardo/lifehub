import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService, SessionFormat } from '@lifehub/database';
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
      scaleId: 'scaleA',
      entries: [
        { gradeId: 'g1', count: 3 },
        { gradeId: null, count: 2 },
      ],
    });

    expect(result).toEqual({ id: 'sess1' });
    expect(gradeScaleFindFirst).toHaveBeenCalledWith({
      where: { id: 'scaleA', userId: 'u1' },
      include: { grades: { select: { id: true } } },
    });
    // The session date is passed through as a full Date, never stringified.
    expect(create.mock.calls[0][0].data.date).toEqual(
      new Date('2026-05-01T18:30:00+02:00'),
    );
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
        scaleId: 'scaleA',
        entries: [{ gradeId: 'foreign', count: 1 }],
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
        scaleId: 'ghost',
        entries: [{ gradeId: 'g1', count: 1 }],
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
    });

    expect(result).toEqual({ id: 'comp1' });
    expect(findFirst).not.toHaveBeenCalled();
    expect(create.mock.calls[0][0].data.format).toBe(SessionFormat.COMPETITION);
  });
});
