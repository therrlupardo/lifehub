import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@lifehub/database';
import type { Contribution } from '@lifehub/domain';
import type {
  ContributionContext,
  ContributionSource,
} from '../../goals/contribution-source';
import { disciplineWhere, readDiscipline } from './climbing-sessions.source';

/**
 * Sums ascents (SUM of histogram `count`). Two modes (ticket 017):
 *
 * - **No `minGradeId`** — cross-scale total: every histogram entry counts
 *   (including the `NULL` "Specjalne" bucket), plus each competition `top`
 *   counts as one gradeless ascent.
 * - **With `minGradeId`** — pinned to that grade's scale: only histogram
 *   entries at or above its `rank` in the same scale count. Gradeless entries
 *   and competition tops are skipped naturally (a difficulty filter can't match
 *   a missing grade).
 *
 * A `discipline` filter applies per block, not per session (#67): in a combined
 * boulder + rope session only the matching block's ascents count.
 */
@Injectable()
export class ClimbingAscentsSource implements ContributionSource {
  readonly key = 'climbing.ascents';
  private readonly logger = new Logger(ClimbingAscentsSource.name);

  constructor(private readonly prisma: PrismaService) {}

  async emit(ctx: ContributionContext): Promise<Contribution[]> {
    const discipline = readDiscipline(ctx.params);
    const minGradeId = readString(ctx.params, 'minGradeId');

    // A difficulty filter pins the goal to a single scale (ticket 017).
    let minRank: number | null = null;
    let scaleId: string | undefined;
    if (minGradeId) {
      const grade = await this.prisma.grade.findUnique({
        where: { id: minGradeId },
        select: { rank: true, scaleId: true },
      });
      if (!grade) {
        this.logger.warn(
          `minGradeId ${minGradeId} not found — no ascents contributed`,
        );
        return [];
      }
      minRank = grade.rank;
      scaleId = grade.scaleId;
    }

    const blockWhere = {
      ...(discipline ? { discipline } : {}),
      ...(scaleId ? { scaleId } : {}),
    };
    const sessions = await this.prisma.climbingSession.findMany({
      where: {
        userId: ctx.userId,
        ...disciplineWhere(discipline),
        ...(scaleId ? { blocks: { some: { scaleId } } } : {}),
      },
      select: {
        id: true,
        date: true,
        blocks: {
          where: blockWhere,
          select: {
            entries: {
              select: {
                id: true,
                count: true,
                grade: { select: { rank: true } },
              },
            },
          },
        },
        competitionEntries: { select: { id: true, top: true } },
      },
    });

    const contributions: Contribution[] = [];
    for (const session of sessions) {
      for (const entry of session.blocks.flatMap((b) => b.entries)) {
        if (minRank !== null) {
          // Difficulty-filtered: skip gradeless entries and those below rank.
          if (entry.grade && entry.grade.rank >= minRank) {
            contributions.push({
              eventDate: session.date,
              value: entry.count,
              ref: entry.id,
              sessionId: session.id,
            });
          }
        } else {
          // Cross-scale total: every entry counts, "Specjalne" included.
          contributions.push({
            eventDate: session.date,
            value: entry.count,
            ref: entry.id,
            sessionId: session.id,
          });
        }
      }
      // Competition tops count as gradeless ascents — only without a filter.
      if (minRank === null) {
        for (const comp of session.competitionEntries) {
          if (comp.top) {
            contributions.push({
              eventDate: session.date,
              value: 1,
              ref: comp.id,
              sessionId: session.id,
            });
          }
        }
      }
    }

    this.logger.log(
      `Computed ${contributions.length} ascent contributions for user ${ctx.userId}`,
    );
    return contributions;
  }
}

/** Reads an optional non-empty string param. */
function readString(
  params: Record<string, unknown>,
  key: string,
): string | undefined {
  const value = params[key];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}
