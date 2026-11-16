import { Module } from '@nestjs/common';
import { UserModule } from '../user/user.module';
import { TrainingController } from './training.controller';
import { TrainingService } from './training.service';
import { TrainingStreakService } from './training-streak.service';
import { QualifiedDaysReader } from './qualified-days.reader';
import { TrainingQualifiedDaysSource } from './sources/training-qualified-days.source';
import { RoutineTaskRefResolver } from './sources/routine-task-ref.resolver';

/**
 * Home-training module: exercise library, routines and sessions (ticket 003).
 * Content (exercise library + starter routines) is seeded by the
 * `seed_training_content` Prisma migration, not at boot — see
 * `libs/database/prisma/migrations/*_seed_training_content/migration.sql`.
 * Its goal strategy (`training.qualifiedDays`) is exported so `GoalsModule`
 * can register it, like the climbing sources; likewise its Odwołanie resolver
 * (`routine`) for `DayPlanModule`.
 */
@Module({
  imports: [UserModule],
  controllers: [TrainingController],
  providers: [
    TrainingService,
    TrainingStreakService,
    QualifiedDaysReader,
    TrainingQualifiedDaysSource,
    RoutineTaskRefResolver,
  ],
  exports: [TrainingQualifiedDaysSource, RoutineTaskRefResolver],
})
export class TrainingModule {}
