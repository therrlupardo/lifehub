import { Injectable, Logger } from '@nestjs/common';
import { Discipline, Prisma, PrismaService } from '@lifehub/database';
import type { Contribution } from '@lifehub/domain';
import type {
  ContributionContext,
  ContributionSource,
} from '../../goals/contribution-source';

/**
 * Cross-scale strategy: one contribution per climbing session (value 1).
 * Optional `discipline` param filters BOULDER vs ROPE. Counts both HISTOGRAM
 * and COMPETITION sessions — a competition is a session too (ticket 017). A
 * combined boulder + rope session (#67) matches both discipline filters, and
 * counts once without one.
 */
@Injectable()
export class ClimbingSessionsSource implements ContributionSource {
  readonly key = 'climbing.sessions';
  private readonly logger = new Logger(ClimbingSessionsSource.name);

  constructor(private readonly prisma: PrismaService) {}

  async emit(ctx: ContributionContext): Promise<Contribution[]> {
    const discipline = readDiscipline(ctx.params);
    const sessions = await this.prisma.climbingSession.findMany({
      where: { userId: ctx.userId, ...disciplineWhere(discipline) },
      select: { id: true, date: true },
    });
    this.logger.log(
      `Fetched ${sessions.length} climbing sessions for user ${ctx.userId}`,
    );
    return sessions.map((session) => ({
      eventDate: session.date,
      value: 1,
      ref: session.id,
      sessionId: session.id,
    }));
  }
}

/**
 * Session filter for a discipline: a COMPETITION carries it on the session, a
 * HISTOGRAM session on any of its blocks. No discipline → no filter.
 */
export function disciplineWhere(
  discipline: Discipline | undefined,
): Prisma.ClimbingSessionWhereInput {
  if (!discipline) return {};
  return { OR: [{ discipline }, { blocks: { some: { discipline } } }] };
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
