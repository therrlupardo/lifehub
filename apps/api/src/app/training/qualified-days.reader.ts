import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@lifehub/database';
import {
  isPlannedSessionComplete,
  qualifiedDaysOf,
  type QualifiedDay,
  type TrainingType,
} from '@lifehub/domain';

/**
 * Reads a user's qualified days (ticket 003) — days with at least one fully
 * completed home-training session, of any type or of one `type`. Shared by the
 * live streak and the `training.qualifiedDays` goal source, so both always
 * agree.
 */
@Injectable()
export class QualifiedDaysReader {
  private readonly logger = new Logger(QualifiedDaysReader.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * The user's qualified days, oldest first, over the whole history. Without
   * `type` a complete session of every training type counts.
   */
  async read(userId: string, type?: TrainingType): Promise<QualifiedDay[]> {
    const sessions = await this.prisma.trainingSession.findMany({
      where: type === undefined ? { userId } : { userId, routine: { type } },
      select: {
        startedAt: true,
        itemsDone: true,
        plannedItemIds: true,
      },
    });
    const days = qualifiedDaysOf(
      sessions.map((session) => ({
        startedAt: session.startedAt,
        complete: isPlannedSessionComplete(session),
      })),
    );
    this.logger.log(
      `Read ${days.length} qualified ${type ?? 'any-type'} days from ${sessions.length} sessions of user ${userId}`,
    );
    return days;
  }
}
