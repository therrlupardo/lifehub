import { Module } from '@nestjs/common';
import { UserModule } from '../user/user.module';
import { ClimbingController } from './climbing.controller';
import { ClimbingService } from './climbing.service';
import { ClimbingSeedService } from './climbing-seed.service';
import { ClimbingSessionsSource } from './sources/climbing-sessions.source';
import { ClimbingAscentsSource } from './sources/climbing-ascents.source';
import { ClimbingMaxGradeSource } from './sources/climbing-max-grade.source';

/**
 * Climbing module — the first real data source feeding the goals backbone.
 * Its contribution strategies are exported so `GoalsModule` can register them
 * in the shared strategy list (ticket 017).
 */
@Module({
  imports: [UserModule],
  controllers: [ClimbingController],
  providers: [
    ClimbingService,
    ClimbingSeedService,
    ClimbingSessionsSource,
    ClimbingAscentsSource,
    ClimbingMaxGradeSource,
  ],
  exports: [
    ClimbingSessionsSource,
    ClimbingAscentsSource,
    ClimbingMaxGradeSource,
  ],
})
export class ClimbingModule {}
