import { Module } from '@nestjs/common';
import { CatchUpService } from './catch-up.service';
import { DayPlanController } from './day-plan.controller';
import { DayPlanService } from './day-plan.service';
import { RecurringTasksService } from './recurring-tasks.service';
import { TASK_REF_RESOLVERS } from './task-ref-resolver';
import { TaskRefResolverRegistry } from './task-ref-resolver.registry';
import { TrainingModule } from '../training/training.module';
import { RoutineTaskRefResolver } from '../training/sources/routine-task-ref.resolver';

/**
 * Plan dnia (#121): plans per day, their Zadania, Zadania cykliczne
 * (materialized lazily on read), Nadrobienie and Odwołania (#125). Model:
 * docs/day-plan.md.
 */
@Module({
  imports: [TrainingModule],
  controllers: [DayPlanController],
  providers: [
    DayPlanService,
    RecurringTasksService,
    CatchUpService,
    TaskRefResolverRegistry,
    // Resolvers injected into the registry, one per Odwołanie kind. Source
    // modules own and export theirs (here: training); Plan dnia wires them.
    {
      provide: TASK_REF_RESOLVERS,
      useFactory: (routine: RoutineTaskRefResolver) => [routine],
      inject: [RoutineTaskRefResolver],
    },
  ],
})
export class DayPlanModule {}
