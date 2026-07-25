import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  ClimbingSession,
  GradeScale,
  Prisma,
  PrismaService,
  SessionFormat,
} from '@lifehub/database';
import type { CreateGradeScaleDto, CreateSessionDto } from './climbing.dto';

/** Grade scales and climbing sessions. Always scoped by `userId` (ADR 0001). */
@Injectable()
export class ClimbingService {
  private readonly logger = new Logger(ClimbingService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Lists the user's grade scales with their ordered rungs. */
  async listScales(userId: string) {
    this.logger.log(`Listing grade scales for user ${userId}`);
    return this.prisma.gradeScale.findMany({
      where: { userId },
      include: { grades: { orderBy: { rank: 'asc' } } },
      orderBy: { createdAt: 'asc' },
    });
  }

  /** Creates a custom grade scale with its rungs. */
  async createScale(
    userId: string,
    dto: CreateGradeScaleDto,
  ): Promise<GradeScale> {
    const scale = await this.prisma.gradeScale.create({
      data: {
        userId,
        name: dto.name,
        discipline: dto.discipline ?? null,
        grades: {
          create: dto.grades.map((g) => ({ rank: g.rank, label: g.label })),
        },
      },
    });
    this.logger.log(`Created grade scale ${scale.id} for user ${userId}`);
    return scale;
  }

  /** Lists the user's climbing sessions, newest first. */
  async listSessions(userId: string) {
    this.logger.log(`Listing climbing sessions for user ${userId}`);
    return this.prisma.climbingSession.findMany({
      where: { userId },
      orderBy: { date: 'desc' },
    });
  }

  /** Full session detail (entries + competition entries), owner-scoped. */
  async getSession(userId: string, id: string) {
    this.logger.log(`Fetching climbing session ${id}`);
    const session = await this.prisma.climbingSession.findFirst({
      where: { id, userId },
      include: { entries: true, competitionEntries: true },
    });
    if (!session) {
      throw new NotFoundException(`Climbing session ${id} not found`);
    }
    return session;
  }

  /** Creates a session. Branches on format; enforces grade↔scale integrity. */
  async createSession(
    userId: string,
    dto: CreateSessionDto,
  ): Promise<ClimbingSession> {
    // Trust the incoming timezone-aware moment as-is — never clear the time.
    const date = new Date(dto.date);

    if (dto.format === SessionFormat.HISTOGRAM) {
      await this.assertGradesBelongToScale(userId, dto);
      const session = await this.prisma.climbingSession.create({
        data: {
          userId,
          date,
          discipline: dto.discipline ?? undefined,
          format: SessionFormat.HISTOGRAM,
          scaleId: dto.scaleId,
          durationMin: dto.durationMin ?? null,
          kcal: dto.kcal ?? null,
          notes: dto.notes ?? null,
          entries: {
            create: (dto.entries ?? []).map((e) => ({
              gradeId: e.gradeId ?? null,
              count: e.count,
            })),
          },
        },
      });
      this.logger.log(`Created histogram session ${session.id}`);
      return session;
    }

    const session = await this.prisma.climbingSession.create({
      data: {
        userId,
        date,
        discipline: dto.discipline ?? undefined,
        format: SessionFormat.COMPETITION,
        compConfig: dto.compConfig as unknown as Prisma.InputJsonValue,
        durationMin: dto.durationMin ?? null,
        kcal: dto.kcal ?? null,
        notes: dto.notes ?? null,
        competitionEntries: {
          create: (dto.competitionEntries ?? []).map((e) => ({
            position: e.position,
            zonesReached: e.zonesReached,
            top: e.top,
            flash: e.flash,
          })),
        },
      },
    });
    this.logger.log(`Created competition session ${session.id}`);
    return session;
  }

  /**
   * Verifies the scale is owned by the user and every graded entry points at a
   * grade of that scale (`grade.scaleId == session.scaleId`). `NULL` gradeIds
   * ("Specjalne") are allowed and skipped.
   */
  private async assertGradesBelongToScale(
    userId: string,
    dto: CreateSessionDto,
  ): Promise<void> {
    const scale = await this.prisma.gradeScale.findFirst({
      where: { id: dto.scaleId, userId },
      include: { grades: { select: { id: true } } },
    });
    if (!scale) {
      throw new NotFoundException(`Grade scale ${dto.scaleId} not found`);
    }
    const owned = new Set(scale.grades.map((g) => g.id));
    for (const entry of dto.entries ?? []) {
      if (entry.gradeId != null && !owned.has(entry.gradeId)) {
        throw new BadRequestException(
          `Grade ${entry.gradeId} does not belong to scale ${dto.scaleId}`,
        );
      }
    }
  }
}
