import { Injectable } from '@nestjs/common';
import { PrismaService } from '@lifehub/database';
import type { Contribution } from '@lifehub/domain';
import type {
  ContributionContext,
  ContributionSource,
} from '../contribution-source';

/** Format daty zdarzenia jako 'YYYY-MM-DD' (UTC) — kontrakt `Contribution`. */
const toEventDate = (d: Date): string => d.toISOString().slice(0, 10);

/**
 * Wbudowana strategia celów ręcznych. Czyta tabelę `ManualEntry` wprost,
 * scoped właścicielem celu i samym celem (`goalId`).
 */
@Injectable()
export class ManualSource implements ContributionSource {
  readonly key = 'manual';

  constructor(private readonly prisma: PrismaService) {}

  async emit(ctx: ContributionContext): Promise<Contribution[]> {
    const rows = await this.prisma.manualEntry.findMany({
      where: { userId: ctx.userId, goalId: ctx.goalId },
    });
    return rows.map((r) => ({
      eventDate: toEventDate(r.eventDate),
      value: r.value,
      ref: r.id,
    }));
  }
}
