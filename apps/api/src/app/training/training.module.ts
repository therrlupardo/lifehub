import { Module } from '@nestjs/common';
import { UserModule } from '../user/user.module';
import { TrainingController } from './training.controller';
import { TrainingService } from './training.service';
import { TrainingSeedService } from './training-seed.service';

/** Home-training module: exercise library, routines and sessions (ticket 003). */
@Module({
  imports: [UserModule],
  controllers: [TrainingController],
  providers: [TrainingService, TrainingSeedService],
})
export class TrainingModule {}
