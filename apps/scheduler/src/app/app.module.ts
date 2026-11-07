import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { DatabaseModule } from '@lifehub/database';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { RemindersModule } from './reminders/reminders.module';

@Module({
  imports: [DatabaseModule, ScheduleModule.forRoot(), RemindersModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
