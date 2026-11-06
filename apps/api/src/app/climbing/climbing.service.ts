import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  ClimbingSession,
  Discipline,
  GradeScale,
  Prisma,
  PrismaService,
  SessionFormat,
} from '@lifehub/database';
import {
  buildGradeChart,
  polishDayRange,
  type ChartGranularity,
  type GradeChartView,
} from '@lifehub/domain';
import type {
  CompConfigDto,
  CreateGradeScaleDto,
  CreateSessionDto,
  HistogramBucketDto,
  SessionBlockDto,
  SessionBlockSummaryDto,
  SessionListItemDto,
  SessionPageDto,
} from './climbing.dto';

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 50;
/** Window that decides the grade chart's default scale (#51). */
const RECENT_SCALE_WINDOW_DAYS = 90;
const DAY_MS = 24 * 60 * 60 * 1000;

/** The shape `listSessions` selects before mapping to a list item. */
const LIST_INCLUDE = {
  // Enum order puts BOULDER before ROPE — boulder is shown first (#67).
  blocks: {
    orderBy: { discipline: 'asc' },
    select: {
      discipline: true,
      scaleId: true,
      scale: { select: { name: true } },
      entries: { select: { gradeId: true, count: true } },
    },
  },
  competitionEntries: {
    orderBy: { position: 'asc' },
    select: { position: true, zonesReached: true, top: true, flash: true },
  },
} satisfies Prisma.ClimbingSessionInclude;

type SessionForList = Prisma.ClimbingSessionGetPayload<{
  include: typeof LIST_INCLUDE;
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
   * One page of the user's sessions, newest first, enriched with ascent total
   * and a compact histogram per discipline block so the history list (#44) renders without
   * a per-row follow-up. Cursor pagination for infinite scroll: pass the
   * previous page's `nextCursor` back as `cursor`. `from` / `to` (#95) keep
   * only sessions dated on those Polish calendar days, both inclusive; the
   * cursor pages within that filter.
   */
  async listSessions(
    userId: string,
    {
      cursor,
      limit = DEFAULT_PAGE_SIZE,
      from,
      to,
    }: { cursor?: string; limit?: number; from?: string; to?: string } = {},
  ): Promise<SessionPageDto> {
    const take = Math.min(
      Math.max(Math.trunc(limit) || DEFAULT_PAGE_SIZE, 1),
      MAX_PAGE_SIZE,
    );
    this.logger.log(
      `Listing climbing sessions for user ${userId} (cursor=${cursor ?? 'start'}, take=${take}, from=${from ?? '-'}, to=${to ?? '-'})`,
    );

    // Fetch one extra row to know whether another page exists. `id` breaks ties
    // on equal dates so the cursor is stable.
    const rows = await this.prisma.climbingSession.findMany({
      where: { userId, ...this.dayRangeFilter(from, to) },
      orderBy: [{ date: 'desc' }, { id: 'desc' }],
      take: take + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      include: LIST_INCLUDE,
    });

    const hasMore = rows.length > take;
    const page = hasMore ? rows.slice(0, take) : rows;

    // Resolve grade labels/ranks once per scale referenced on this page.
    const scaleIds = [
      ...new Set(page.flatMap((s) => s.blocks.map((b) => b.scaleId))),
    ];
    const gradesByScale = await this.loadGrades(scaleIds);

    return {
      items: page.map((s) => this.toListItem(s, gradesByScale)),
      nextCursor: hasMore ? page[page.length - 1].id : null,
    };
  }

  /** `date` bounds for the optional inclusive day filter of `listSessions`. */
  private dayRangeFilter(
    from?: string,
    to?: string,
  ): Prisma.ClimbingSessionWhereInput {
    if (!from && !to) return {};
    const { start, end } = polishDayRange(from ?? to ?? '', to ?? from ?? '');
    return {
      date: { ...(from ? { gte: start } : {}), ...(to ? { lt: end } : {}) },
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

  /**
   * Grade progression chart (#51): graded ascents of HISTOGRAM sessions on one
   * scale, bucketed per period. Without `scaleId` it charts the scale with the
   * most ascents in the last 90 days (else the most recently used one).
   * "Specjalne" and competition tops have no grade and are left out.
   */
  async gradeChart(
    userId: string,
    granularity: ChartGranularity,
    scaleId?: string,
  ): Promise<GradeChartView> {
    this.logger.log(
      `Building ${granularity} grade chart for user ${userId} (scale=${scaleId ?? 'default'})`,
    );
    const entries = await this.prisma.sessionEntry.findMany({
      where: {
        gradeId: { not: null },
        count: { gt: 0 },
        block: { session: { userId, format: SessionFormat.HISTOGRAM } },
      },
      select: {
        count: true,
        grade: { select: { rank: true } },
        block: {
          select: { scaleId: true, session: { select: { date: true } } },
        },
      },
    });
    const ascents = entries.flatMap((entry) =>
      entry.grade
        ? [
            {
              scaleId: entry.block.scaleId,
              date: entry.block.session.date,
              rank: entry.grade.rank,
              count: entry.count,
            },
          ]
        : [],
    );

    const charted = scaleId ?? this.defaultChartScale(ascents);
    const scaleIds = [...new Set(ascents.map((ascent) => ascent.scaleId))];
    const scales = await this.prisma.gradeScale.findMany({
      where: {
        userId,
        id: { in: charted ? [...scaleIds, charted] : scaleIds },
      },
      include: { grades: { select: { rank: true, label: true } } },
      orderBy: { createdAt: 'asc' },
    });
    const chartedScale = scales.find((scale) => scale.id === charted);
    if (scaleId && !chartedScale) {
      throw new NotFoundException(`Grade scale ${scaleId} not found`);
    }

    const chart = chartedScale
      ? buildGradeChart(
          ascents.filter((ascent) => ascent.scaleId === chartedScale.id),
          chartedScale.grades,
          granularity,
        )
      : { periods: [], series: [] };
    return {
      scales: scales
        .filter((scale) => scaleIds.includes(scale.id))
        .map((scale) => ({ id: scale.id, name: scale.name })),
      scaleId: chartedScale?.id ?? null,
      granularity,
      ...chart,
    };
  }

  /** The scale with the most recent-window ascents, else the latest-used one. */
  private defaultChartScale(
    ascents: { scaleId: string; date: Date; count: number }[],
  ): string | null {
    if (ascents.length === 0) return null;
    const since = Date.now() - RECENT_SCALE_WINDOW_DAYS * DAY_MS;
    const recentCounts = new Map<string, number>();
    for (const ascent of ascents) {
      if (ascent.date.getTime() < since) continue;
      recentCounts.set(
        ascent.scaleId,
        (recentCounts.get(ascent.scaleId) ?? 0) + ascent.count,
      );
    }
    const [busiest] = [...recentCounts].sort((a, b) => b[1] - a[1]);
    if (busiest) return busiest[0];
    const latest = ascents.reduce((a, b) => (b.date > a.date ? b : a));
    return latest.scaleId;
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
    gradesByScale: Map<string, Map<string, GradeRung>>,
  ): SessionListItemDto {
    const blocks: SessionBlockSummaryDto[] = s.blocks.map((b) => {
      const histogram = this.buildHistogram(
        b.entries,
        gradesByScale.get(b.scaleId) ?? new Map(),
      );
      return {
        discipline: b.discipline,
        scaleName: b.scale.name,
        totalAscents: histogram.reduce((n, h) => n + h.count, 0),
        histogram,
      };
    });
    // Histogram ascents plus competition tops (a top counts as an ascent).
    const tops = s.competitionEntries.filter((e) => e.top).length;
    const totalAscents = blocks.reduce((n, b) => n + b.totalAscents, 0) + tops;
    return {
      id: s.id,
      date: s.date,
      disciplines:
        s.format === SessionFormat.COMPETITION
          ? [s.discipline ?? Discipline.BOULDER]
          : blocks.map((b) => b.discipline),
      format: s.format,
      totalAscents,
      blocks,
      competition:
        s.format === SessionFormat.COMPETITION && s.compConfig
          ? {
              config: s.compConfig as unknown as CompConfigDto,
              entries: s.competitionEntries,
            }
          : null,
      durationMin: s.durationMin,
      kcal: s.kcal,
      notes: s.notes,
      name: s.name ?? null,
    };
  }

  /**
   * Full-ladder histogram of one block: every grade of its scale, rank
   * ascending, with count 0 where there were no ascents — keeps the
   * distribution's x-axis stable across sessions. The NULL-grade "Specjalne"
   * bucket is appended last, only when it has ascents.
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

  /** Full session detail (blocks with entries + competition entries), owner-scoped. */
  async getSession(userId: string, id: string) {
    this.logger.log(`Fetching climbing session ${id}`);
    const session = await this.prisma.climbingSession.findFirst({
      where: { id, userId },
      include: {
        blocks: { orderBy: { discipline: 'asc' }, include: { entries: true } },
        competitionEntries: { orderBy: { position: 'asc' } },
      },
    });
    if (!session) {
      throw new NotFoundException(`Climbing session ${id} not found`);
    }
    return session;
  }

  /**
   * Creates a session (histogram or competition); see `sessionWriteData` for
   * the per-format shape and the grade↔scale integrity check.
   */
  async createSession(
    userId: string,
    dto: CreateSessionDto,
  ): Promise<ClimbingSession> {
    const data = await this.sessionWriteData(userId, dto);
    const session = await this.prisma.climbingSession.create({
      data: { userId, ...data },
    });
    this.logger.log(
      `Created ${dto.format.toLowerCase()} session ${session.id} for user ${userId}`,
    );
    return session;
  }

  /**
   * Replaces a session wholesale (#94): its date, metadata and format-specific
   * content. Blocks with their entries and competition entries are dropped and
   * recreated in one transaction, so a failed write leaves the old session
   * intact. Another user's session is reported as not found.
   */
  async updateSession(
    userId: string,
    id: string,
    dto: CreateSessionDto,
  ): Promise<ClimbingSession> {
    await this.assertOwnSession(userId, id);
    const data = await this.sessionWriteData(userId, dto);
    const session = await this.prisma.$transaction(async (tx) => {
      await tx.sessionBlock.deleteMany({ where: { sessionId: id } });
      await tx.competitionEntry.deleteMany({ where: { sessionId: id } });
      return tx.climbingSession.update({ where: { id }, data });
    });
    this.logger.log(
      `Updated ${dto.format.toLowerCase()} session ${id} for user ${userId}`,
    );
    return session;
  }

  /** Deletes a session; its blocks, entries and results cascade (#94). */
  async deleteSession(userId: string, id: string): Promise<void> {
    const { count } = await this.prisma.climbingSession.deleteMany({
      where: { id, userId },
    });
    if (count === 0) {
      throw new NotFoundException(`Climbing session ${id} not found`);
    }
    this.logger.log(`Deleted climbing session ${id} for user ${userId}`);
  }

  private async assertOwnSession(userId: string, id: string): Promise<void> {
    const session = await this.prisma.climbingSession.findFirst({
      where: { id, userId },
      select: { id: true },
    });
    if (!session) {
      throw new NotFoundException(`Climbing session ${id} not found`);
    }
  }

  /**
   * The session columns and nested children written by both create and update.
   * Branches on format: a HISTOGRAM session carries its blocks with entries
   * (after enforcing grade↔scale integrity per block) and clears the
   * competition-only fields; a COMPETITION session carries its config and
   * per-route results. The incoming timezone-aware moment is trusted as-is —
   * the time is never cleared.
   */
  private async sessionWriteData(
    userId: string,
    dto: CreateSessionDto,
  ): Promise<Omit<Prisma.ClimbingSessionUncheckedCreateInput, 'userId'>> {
    const common = {
      date: new Date(dto.date),
      durationMin: dto.durationMin ?? null,
      kcal: dto.kcal ?? null,
      notes: dto.notes ?? null,
    };

    switch (dto.format) {
      case SessionFormat.HISTOGRAM: {
        const blocks = dto.blocks ?? [];
        for (const block of blocks) {
          await this.assertGradesBelongToScale(userId, block);
        }
        return {
          ...common,
          format: SessionFormat.HISTOGRAM,
          discipline: null,
          compConfig: Prisma.DbNull,
          name: null,
          blocks: {
            create: blocks.map((b) => ({
              discipline: b.discipline,
              scaleId: b.scaleId,
              entries: {
                create: b.entries.map((e) => ({
                  gradeId: e.gradeId ?? null,
                  count: e.count,
                })),
              },
            })),
          },
        };
      }
      case SessionFormat.COMPETITION:
        return {
          ...common,
          format: SessionFormat.COMPETITION,
          discipline: dto.discipline ?? Discipline.BOULDER,
          compConfig: dto.compConfig as unknown as Prisma.InputJsonValue,
          name: dto.name?.trim() ?? null,
          competitionEntries: {
            create: (dto.competitionEntries ?? []).map((e) => ({
              position: e.position,
              zonesReached: e.zonesReached,
              top: e.top,
              flash: e.flash,
            })),
          },
        };
    }
  }

  /**
   * Verifies the block's scale is owned by the user and every graded entry
   * points at a grade of that scale (`grade.scaleId == block.scaleId`). `NULL`
   * gradeIds ("Specjalne") are allowed and skipped.
   */
  private async assertGradesBelongToScale(
    userId: string,
    block: SessionBlockDto,
  ): Promise<void> {
    const scale = await this.prisma.gradeScale.findFirst({
      where: { id: block.scaleId, userId },
      include: { grades: { select: { id: true } } },
    });
    if (!scale) {
      throw new NotFoundException(`Grade scale ${block.scaleId} not found`);
    }
    const owned = new Set(scale.grades.map((g) => g.id));
    for (const entry of block.entries) {
      if (entry.gradeId != null && !owned.has(entry.gradeId)) {
        throw new BadRequestException(
          `Grade ${entry.gradeId} does not belong to scale ${block.scaleId}`,
        );
      }
    }
  }
}
