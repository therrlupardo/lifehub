import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@lifehub/database';
import type { Contribution } from '@lifehub/domain';
import type {
  ContributionContext,
  ContributionSource,
} from '../contribution-source';

/**
 * Built-in strategy for manual goals. Reads the `ManualEntry` table directly,
 * scoped to the goal's owner and the goal itself (`goalId`).
 */
@Injectable()
export class ManualSource implements ContributionSource {
  readonly key = 'manual';
  private readonly logger = new Logger(ManualSource.name);

  constructor(private readonly prisma: PrismaService) {}

  async emit(ctx: ContributionContext): Promise<Contribution[]> {
    const rows = await this.prisma.manualEntry.findMany({
      where: { userId: ctx.userId, goalId: ctx.goalId },
    });
    this.logger.log(
      `Fetched ${rows.length} manual entries for goal ${ctx.goalId}`,
    );
    return rows.map((r) => ({
      eventDate: r.eventDate,
      value: r.value,
      ref: r.id,
    }));
  }
}
