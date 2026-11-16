import { Module } from '@nestjs/common';
import { DatabaseModule } from '@lifehub/database';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { UserModule } from './user/user.module';
import { GoalsModule } from './goals/goals.module';
import { ClimbingModule } from './climbing/climbing.module';
import { TrainingModule } from './training/training.module';
import { NotificationsModule } from './notifications/notifications.module';
import { DayPlanModule } from './day-plan/day-plan.module';

@Module({
  imports: [
    DatabaseModule,
    AuthModule,
    UserModule,
    GoalsModule,
    ClimbingModule,
    TrainingModule,
    NotificationsModule,
    DayPlanModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
