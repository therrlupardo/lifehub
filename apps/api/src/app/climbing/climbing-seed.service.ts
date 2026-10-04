import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Discipline, PrismaService } from '@lifehub/database';
import { OwnerService } from '../user/owner.service';

interface ScaleSeed {
  name: string;
  discipline: Discipline;
  labels: string[];
}

/** Seed scales — official ladders plus the two home-wall scales (ticket 017). */
const SCALE_SEEDS: ScaleSeed[] = [
  {
    name: 'Murall',
    discipline: Discipline.BOULDER,
    labels: ['1', '2', '3', '4', '5', '6', '7', '8', '9'],
  },
  {
    name: 'Problem',
    discipline: Discipline.BOULDER,
    labels: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
  },
  {
    name: 'Delta',
    discipline: Discipline.BOULDER,
    labels: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
  },
  {
    name: 'Font',
    discipline: Discipline.BOULDER,
    labels: [
      '3',
      '4',
      '4+',
      '5',
      '5+',
      '6A',
      '6A+',
      '6B',
      '6B+',
      '6C',
      '6C+',
      '7A',
      '7A+',
      '7B',
      '7B+',
      '7C',
      '7C+',
      '8A',
      '8A+',
      '8B',
      '8B+',
      '8C',
      '8C+',
      '9A',
    ],
  },
  {
    name: 'French',
    discipline: Discipline.ROPE,
    labels: [
      '4',
      '5a',
      '5b',
      '5c',
      '6a',
      '6a+',
      '6b',
      '6b+',
      '6c',
      '6c+',
      '7a',
      '7a+',
      '7b',
      '7b+',
      '7c',
      '7c+',
      '8a',
      '8a+',
      '8b',
      '8b+',
      '8c',
      '8c+',
      '9a',
      '9a+',
      '9b',
      '9b+',
      '9c',
    ],
  },
];

/**
 * Idempotently seeds the official grade scales for the owner at boot. Ranks are
 * the 1-based label order; a scale already present (by name) is left untouched
 * so relabeling in the app is never overwritten.
 */
@Injectable()
export class ClimbingSeedService implements OnModuleInit {
  private readonly logger = new Logger(ClimbingSeedService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly owner: OwnerService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.seedForOwner();
  }

  /** Ensures every seed scale exists for the owner; returns how many it added. */
  async seedForOwner(): Promise<number> {
    const userId = await this.owner.ensureOwner();
    let created = 0;
    for (const seed of SCALE_SEEDS) {
      const existing = await this.prisma.gradeScale.findFirst({
        where: { userId, name: seed.name },
        select: { id: true },
      });
      if (existing) continue;
      await this.prisma.gradeScale.create({
        data: {
          userId,
          name: seed.name,
          discipline: seed.discipline,
          grades: {
            create: seed.labels.map((label, i) => ({ rank: i + 1, label })),
          },
        },
      });
      created += 1;
    }
    this.logger.log(`Seeded ${created} grade scale(s) for owner ${userId}`);
    return created;
  }
}
