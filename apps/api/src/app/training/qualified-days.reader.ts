import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@lifehub/database';
import {
  isSessionComplete,
  qualifiedDaysOf,
  type QualifiedDay,
  type RoutineItem,
  type TrainingType,
} from '@lifehub/domain';

/**
 * Reads a user's qualified days of one training type (ticket 003) — days with
 * at least one fully completed session. Shared by the live streak and the
 * `training.qualifiedDays` goal source, so both always agree.
 */
@Injectable()
export class QualifiedDaysReader {
  private readonly logger = new Logger(QualifiedDaysReader.name);

  constructor(private readonly prisma: PrismaService) {}

  /** The user's qualified days of `type`, oldest first, over the whole history. */
  async read(userId: string, type: TrainingType): Promise<QualifiedDay[]> {
    const sessions = await this.prisma.trainingSession.findMany({
      where: { userId, routine: { type } },
      select: {
        startedAt: true,
        itemsDone: true,
        routine: { select: { items: { select: { id: true } } } },
      },
    });
    const days = qualifiedDaysOf(
      sessions.map((session) => ({
        startedAt: session.startedAt,
        complete: isSessionComplete(
          { itemsDone: session.itemsDone },
          // Completion only depends on item ids — cast the id-only shape.
          { items: session.routine.items as RoutineItem[] },
        ),
      })),
    );
    this.logger.log(
      `Read ${days.length} qualified ${type} days from ${sessions.length} sessions of user ${userId}`,
    );
    return days;
  }
}
