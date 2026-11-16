import { Module } from '@nestjs/common';
import { CatchUpService } from './catch-up.service';
import { DayPlanController } from './day-plan.controller';
import { DayPlanService } from './day-plan.service';
import { RecurringTasksService } from './recurring-tasks.service';

/**
 * Plan dnia (#121): plans per day, their Zadania, Zadania cykliczne
 * (materialized lazily on read) and Nadrobienie. Model: docs/day-plan.md.
 */
@Module({
  controllers: [DayPlanController],
  providers: [DayPlanService, RecurringTasksService, CatchUpService],
})
export class DayPlanModule {}
