import { Injectable } from '@nestjs/common';
import { ManualEntry, PrismaService } from '@lifehub/database';

/** Dane wejściowe pojedynczego wpisu ręcznego. */
export interface CreateManualEntryInput {
  eventDate: string; // ISO 'YYYY-MM-DD'
  value: number;
  note?: string;
}

/** Zapis celów ręcznych (pseudo-moduł `manual`). Zawsze scoped `userId`. */
@Injectable()
export class ManualEntryService {
  constructor(private readonly prisma: PrismaService) {}

  create(
    userId: string,
    goalId: string,
    input: CreateManualEntryInput,
  ): Promise<ManualEntry> {
    return this.prisma.manualEntry.create({
      data: {
        userId,
        goalId,
        eventDate: new Date(`${input.eventDate}T00:00:00.000Z`),
        value: input.value,
        note: input.note,
      },
    });
  }
}
