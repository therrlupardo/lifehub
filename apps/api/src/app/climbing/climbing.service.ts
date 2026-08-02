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
import type {
  CreateGradeScaleDto,
  CreateSessionDto,
  HistogramBucketDto,
  SessionListItemDto,
  SessionPageDto,
} from './climbing.dto';

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 50;

/** The shape `listSessions` selects before mapping to a list item. */
type SessionForList = Prisma.ClimbingSessionGetPayload<{
  include: {
    scale: { select: { name: true } };
    entries: { select: { gradeId: true; count: true } };
    competitionEntries: { select: { top: true } };
  };
}>;
type GradeRung = { id: string; rank: number; label: string };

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

  /**
   * One page of the user's sessions, newest first, enriched with ascent total,
   * compact histogram and scale name so the history list (#44) renders without
   * a per-row follow-up. Cursor pagination for infinite scroll: pass the
   * previous page's `nextCursor` back as `cursor`.
   */
  async listSessions(
    userId: string,
    cursor?: string,
    limit = DEFAULT_PAGE_SIZE,
  ): Promise<SessionPageDto> {
    const take = Math.min(
      Math.max(Math.trunc(limit) || DEFAULT_PAGE_SIZE, 1),
      MAX_PAGE_SIZE,
    );
    this.logger.log(
      `Listing climbing sessions for user ${userId} (cursor=${cursor ?? 'start'}, take=${take})`,
    );

    // Fetch one extra row to know whether another page exists. `id` breaks ties
    // on equal dates so the cursor is stable.
    const rows = await this.prisma.climbingSession.findMany({
      where: { userId },
      orderBy: [{ date: 'desc' }, { id: 'desc' }],
      take: take + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      include: {
        scale: { select: { name: true } },
        entries: { select: { gradeId: true, count: true } },
        competitionEntries: { select: { top: true } },
      },
    });

    const hasMore = rows.length > take;
    const page = hasMore ? rows.slice(0, take) : rows;

    // Resolve grade labels/ranks once per scale referenced on this page.
    const scaleIds = [
      ...new Set(page.map((s) => s.scaleId).filter((x): x is string => !!x)),
    ];
    const gradesByScale = await this.loadGrades(scaleIds);

    return {
      items: page.map((s) =>
        this.toListItem(s, gradesByScale.get(s.scaleId ?? '') ?? new Map()),
      ),
      nextCursor: hasMore ? page[page.length - 1].id : null,
    };
  }

  /** Count of the user's sessions dated within the current calendar year. */
  async sessionStats(userId: string): Promise<{ thisYear: number }> {
    const year = new Date().getFullYear();
    const start = new Date(year, 0, 1);
    const end = new Date(year + 1, 0, 1);
    this.logger.log(`Counting ${year} climbing sessions for user ${userId}`);
    const thisYear = await this.prisma.climbingSession.count({
      where: { userId, date: { gte: start, lt: end } },
    });
    return { thisYear };
  }

  /** Grade rungs keyed by scaleId, each an inner map gradeId → rung. */
  private async loadGrades(
    scaleIds: string[],
  ): Promise<Map<string, Map<string, GradeRung>>> {
    const out = new Map<string, Map<string, GradeRung>>();
    if (scaleIds.length === 0) return out;
    const grades = await this.prisma.grade.findMany({
      where: { scaleId: { in: scaleIds } },
      select: { id: true, rank: true, label: true, scaleId: true },
    });
    for (const g of grades) {
      let inner = out.get(g.scaleId);
      if (!inner) {
        inner = new Map();
        out.set(g.scaleId, inner);
      }
      inner.set(g.id, { id: g.id, rank: g.rank, label: g.label });
    }
    return out;
  }

  /** Maps a fetched session to its enriched list item. */
  private toListItem(
    s: SessionForList,
    grades: Map<string, GradeRung>,
  ): SessionListItemDto {
    const histogram = this.buildHistogram(s.entries, grades);
    // Histogram ascents plus competition tops (a top counts as an ascent).
    const tops = s.competitionEntries.filter((e) => e.top).length;
    const totalAscents = histogram.reduce((n, b) => n + b.count, 0) + tops;
    return {
      id: s.id,
      date: s.date,
      discipline: s.discipline,
      format: s.format,
      scaleName: s.scale?.name ?? null,
      totalAscents,
      histogram,
      durationMin: s.durationMin,
      kcal: s.kcal,
      notes: s.notes,
      name: s.name ?? null,
    };
  }

  /**
   * Full-ladder histogram: every grade of the session's scale, rank
   * ascending, with count 0 where there were no ascents — keeps the
   * distribution's x-axis stable across sessions. The NULL-grade "Specjalne"
   * bucket is appended last, only when it has ascents. Scale-less sessions
   * (e.g. COMPETITION) get an empty histogram since `grades` is empty.
   */
  private buildHistogram(
    entries: { gradeId: string | null; count: number }[],
    grades: Map<string, GradeRung>,
  ): HistogramBucketDto[] {
    const byGrade = new Map<string | null, number>();
    for (const e of entries) {
      byGrade.set(e.gradeId, (byGrade.get(e.gradeId) ?? 0) + e.count);
    }
    const rungs = [...grades.values()].sort((a, b) => a.rank - b.rank);
    const buckets: HistogramBucketDto[] = rungs.map((rung) => ({
      label: rung.label,
      count: byGrade.get(rung.id) ?? 0,
      special: false,
    }));
    const specialCount = byGrade.get(null) ?? 0;
    if (specialCount > 0) {
      buckets.push({ label: 'Specjalne', count: specialCount, special: true });
    }
    return buckets;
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
        name: dto.name?.trim() ?? null,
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
