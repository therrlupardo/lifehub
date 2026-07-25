import { Injectable, Logger } from '@nestjs/common';
import { Discipline, PrismaService } from '@lifehub/database';
import type { Contribution } from '@lifehub/domain';
import type {
  ContributionContext,
  ContributionSource,
} from '../../goals/contribution-source';

/**
 * Cross-scale strategy: one contribution per climbing session (value 1).
 * Optional `discipline` param filters BOULDER vs ROPE. Counts both HISTOGRAM
 * and COMPETITION sessions — a competition is a session too (ticket 017).
 */
@Injectable()
export class ClimbingSessionsSource implements ContributionSource {
  readonly key = 'climbing.sessions';
  private readonly logger = new Logger(ClimbingSessionsSource.name);

  constructor(private readonly prisma: PrismaService) {}

  async emit(ctx: ContributionContext): Promise<Contribution[]> {
    const discipline = readDiscipline(ctx.params);
    const sessions = await this.prisma.climbingSession.findMany({
      where: { userId: ctx.userId, ...(discipline ? { discipline } : {}) },
      select: { id: true, date: true },
    });
    this.logger.log(
      `Fetched ${sessions.length} climbing sessions for user ${ctx.userId}`,
    );
    return sessions.map((s) => ({ eventDate: s.date, value: 1, ref: s.id }));
  }
}

/** Reads an optional, validated `discipline` param. */
export function readDiscipline(
  params: Record<string, unknown>,
): Discipline | undefined {
  const value = params['discipline'];
  return value === Discipline.BOULDER || value === Discipline.ROPE
    ? value
    : undefined;
}
