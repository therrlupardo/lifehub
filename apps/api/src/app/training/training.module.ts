import { Module } from '@nestjs/common';
import { UserModule } from '../user/user.module';
import { TrainingController } from './training.controller';
import { TrainingService } from './training.service';

/**
 * Home-training module: exercise library, routines and sessions (ticket 003).
 * Content (exercise library + starter routines) is seeded by the
 * `seed_training_content` Prisma migration, not at boot — see
 * `libs/database/prisma/migrations/*_seed_training_content/migration.sql`.
 */
@Module({
  imports: [UserModule],
  controllers: [TrainingController],
  providers: [TrainingService],
})
export class TrainingModule {}
