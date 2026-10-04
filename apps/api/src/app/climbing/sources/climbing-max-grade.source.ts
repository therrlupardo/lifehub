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
 * scale. Reads the session blocks graded on that scale (#67), so either half
 * of a combined session counts. Emits one contribution per graded histogram entry; the engine takes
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

    const blocks = await this.prisma.sessionBlock.findMany({
      where: { scaleId, session: { userId: ctx.userId } },
      select: {
        session: { select: { id: true, date: true } },
        entries: {
          where: { gradeId: { not: null } },
          select: { id: true, grade: { select: { rank: true } } },
        },
      },
    });

    const contributions: Contribution[] = [];
    for (const block of blocks) {
      for (const entry of block.entries) {
        if (entry.grade) {
          contributions.push({
            eventDate: block.session.date,
            value: entry.grade.rank,
            ref: entry.id,
            sessionId: block.session.id,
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
