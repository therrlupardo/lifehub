import { Injectable, Logger } from '@nestjs/common';
import { ManualEntry, PrismaService } from '@lifehub/database';

/** Input for a single manual entry. `eventDate` is a full ISO datetime. */
export interface CreateManualEntryInput {
  eventDate: string;
  value: number;
  note?: string;
}

/** Writes manual goal entries (the `manual` pseudo-module). Always scoped by `userId`. */
@Injectable()
export class ManualEntryService {
  private readonly logger = new Logger(ManualEntryService.name);

  constructor(private readonly prisma: PrismaService) {}

  async create(
    userId: string,
    goalId: string,
    input: CreateManualEntryInput,
  ): Promise<ManualEntry> {
    // Trust the incoming timezone-aware moment as-is — never clear the time.
    const entry = await this.prisma.manualEntry.create({
      data: {
        userId,
        goalId,
        eventDate: new Date(input.eventDate),
        value: input.value,
        note: input.note,
      },
    });
    this.logger.log(`Created manual entry ${entry.id} for goal ${goalId}`);
    return entry;
  }
}
