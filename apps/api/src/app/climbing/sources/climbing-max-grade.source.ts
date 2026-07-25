import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@lifehub/database';
import type { Contribution } from '@lifehub/domain';
import type {
  ContributionContext,
  ContributionSource,
} from '../../goals/contribution-source';

/**
 * THRESHOLD strategy: the hardest grade climbed, as a `rank` (ticket 017).
 * Pinned to a single scale (`scaleId` param) — ranks only compare within one
 * scale. Emits one contribution per graded histogram entry; the engine takes
 * the best (MAX under GTE). Gradeless entries and competitions are ignored.
 */
@Injectable()
export class ClimbingMaxGradeSource implements ContributionSource {
  readonly key = 'climbing.maxGrade';
  private readonly logger = new Logger(ClimbingMaxGradeSource.name);

  constructor(private readonly prisma: PrismaService) {}

  async emit(ctx: ContributionContext): Promise<Contribution[]> {
    const scaleId = ctx.params['scaleId'];
    if (typeof scaleId !== 'string' || scaleId.length === 0) {
      this.logger.warn('climbing.maxGrade requires a scaleId param');
      return [];
    }

    const sessions = await this.prisma.climbingSession.findMany({
      where: { userId: ctx.userId, scaleId },
      select: {
        date: true,
        entries: {
          where: { gradeId: { not: null } },
          select: { id: true, grade: { select: { rank: true } } },
        },
      },
    });

    const contributions: Contribution[] = [];
    for (const session of sessions) {
      for (const entry of session.entries) {
        if (entry.grade) {
          contributions.push({
            eventDate: session.date,
            value: entry.grade.rank,
            ref: entry.id,
          });
        }
      }
    }

    this.logger.log(
      `Computed ${contributions.length} max-grade contributions for user ${ctx.userId}`,
    );
    return contributions;
  }
}
