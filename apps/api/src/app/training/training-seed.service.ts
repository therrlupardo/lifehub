import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PrismaService, TrainingType } from '@lifehub/database';
import { OwnerService } from '../user/owner.service';

interface ExerciseSeed {
  name: string;
  description: string;
}

// TODO: replace/extend this curated starter set with a full import from the
// Free Exercise DB (https://github.com/yuhonas/free-exercise-db) — a
// follow-up, deliberately out of scope for this PR (ticket 003).
const EXERCISE_SEEDS: ExerciseSeed[] = [
  {
    name: 'Hamstring floor stretch',
    description:
      'Sit with one leg extended, the other bent, and reach toward the extended foot, keeping the back straight.',
  },
  {
    name: 'Hip flexor lunge stretch',
    description:
      'Kneel in a low lunge with the back knee down and gently push the hips forward.',
  },
  {
    name: 'Cat-cow spinal mobility',
    description:
      'On hands and knees, alternate arching and rounding the spine in a slow, controlled flow.',
  },
  {
    name: 'Shoulder doorway stretch',
    description:
      'Place a forearm on a doorframe and lean forward through the door to open the chest and shoulder.',
  },
  {
    name: 'Standing quad stretch',
    description:
      'Standing on one leg, pull the opposite heel toward the glute, keeping knees together.',
  },
  {
    name: 'Seated forward fold',
    description:
      'Sit with both legs extended and hinge at the hips to reach toward the toes.',
  },
  {
    name: 'Half-crimp hang, 20mm edge',
    description:
      'Hang from a 20mm edge in a half-crimp grip, shoulders engaged, feet off the ground or lightly assisted.',
  },
  {
    name: 'Open-hand hang, jug',
    description:
      'Hang from a large jug hold in an open-hand grip to build base finger and shoulder strength.',
  },
  {
    name: 'Three-finger pocket hang',
    description:
      'Hang from a medium pocket using the middle three fingers, alternating hands across sets.',
  },
  {
    name: 'Hangboard pull-up',
    description:
      'From a dead hang on the hangboard jugs, pull up until the chin clears the board.',
  },
];

interface RoutineSeed {
  name: string;
  type: TrainingType;
  items: {
    exerciseName: string;
    sets: number;
    durationS: number | null;
    reps: number | null;
    restS: number;
  }[];
}

const ROUTINE_SEEDS: RoutineSeed[] = [
  {
    name: 'Evening stretch routine',
    type: TrainingType.stretching,
    items: [
      {
        exerciseName: 'Hamstring floor stretch',
        sets: 2,
        durationS: 45,
        reps: null,
        restS: 20,
      },
      {
        exerciseName: 'Hip flexor lunge stretch',
        sets: 2,
        durationS: 45,
        reps: null,
        restS: 20,
      },
      {
        exerciseName: 'Cat-cow spinal mobility',
        sets: 1,
        durationS: 60,
        reps: null,
        restS: 15,
      },
      {
        exerciseName: 'Shoulder doorway stretch',
        sets: 2,
        durationS: 30,
        reps: null,
        restS: 15,
      },
      {
        exerciseName: 'Standing quad stretch',
        sets: 2,
        durationS: 30,
        reps: null,
        restS: 15,
      },
      {
        exerciseName: 'Seated forward fold',
        sets: 1,
        durationS: 60,
        reps: null,
        restS: 0,
      },
    ],
  },
  {
    name: 'Hangboard strength session',
    type: TrainingType.hangboard,
    items: [
      {
        exerciseName: 'Half-crimp hang, 20mm edge',
        sets: 5,
        durationS: 10,
        reps: null,
        restS: 90,
      },
      {
        exerciseName: 'Open-hand hang, jug',
        sets: 4,
        durationS: 15,
        reps: null,
        restS: 60,
      },
      {
        exerciseName: 'Three-finger pocket hang',
        sets: 4,
        durationS: 10,
        reps: null,
        restS: 90,
      },
      {
        exerciseName: 'Hangboard pull-up',
        sets: 3,
        durationS: null,
        reps: 5,
        restS: 120,
      },
    ],
  },
];

/**
 * Idempotently seeds a starter exercise library and a couple of sample
 * routines for the owner at boot (ticket 003). Matches by name so relabeling
 * or editing content in the app is never overwritten.
 */
@Injectable()
export class TrainingSeedService implements OnModuleInit {
  private readonly logger = new Logger(TrainingSeedService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly owner: OwnerService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.seedExercises();
    await this.seedRoutines();
  }

  /** Ensures every seed exercise exists; returns how many it added. */
  async seedExercises(): Promise<number> {
    let created = 0;
    for (const seed of EXERCISE_SEEDS) {
      const existing = await this.prisma.exercise.findFirst({
        where: { name: seed.name },
        select: { id: true },
      });
      if (existing) continue;
      await this.prisma.exercise.create({
        data: { name: seed.name, description: seed.description, media: [] },
      });
      created += 1;
    }
    this.logger.log(`Seeded ${created} exercise(s)`);
    return created;
  }

  /** Ensures every seed routine exists for the owner; returns how many it added. */
  async seedRoutines(): Promise<number> {
    const userId = await this.owner.ensureOwner();
    let created = 0;
    for (const seed of ROUTINE_SEEDS) {
      const existing = await this.prisma.routine.findFirst({
        where: { userId, name: seed.name },
        select: { id: true },
      });
      if (existing) continue;

      const exercises = await this.prisma.exercise.findMany({
        where: { name: { in: seed.items.map((i) => i.exerciseName) } },
        select: { id: true, name: true },
      });
      const exerciseIdByName = new Map(exercises.map((e) => [e.name, e.id]));

      await this.prisma.routine.create({
        data: {
          userId,
          name: seed.name,
          type: seed.type,
          items: {
            create: seed.items.map((item, order) => {
              const exerciseId = exerciseIdByName.get(item.exerciseName);
              if (!exerciseId) {
                throw new Error(
                  `Seed exercise "${item.exerciseName}" not found for routine "${seed.name}"`,
                );
              }
              return {
                exerciseId,
                order,
                sets: item.sets,
                durationS: item.durationS,
                reps: item.reps,
                restS: item.restS,
              };
            }),
          },
        },
      });
      created += 1;
    }
    this.logger.log(`Seeded ${created} routine(s) for owner ${userId}`);
    return created;
  }
}
