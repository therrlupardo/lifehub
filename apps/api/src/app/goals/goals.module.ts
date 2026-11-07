import { Module } from '@nestjs/common';
import { CONTRIBUTION_SOURCES } from './contribution-source';
import { ContributionSourceRegistry } from './contribution-source.registry';
import { ManualSource } from './sources/manual.source';
import { ManualEntryService } from './manual-entry.service';
import { GoalContributionsService } from './goal-contributions.service';
import { OwnedGoalLookup } from './owned-goal.lookup';
import { GoalsService } from './goals.service';
import { GoalsController } from './goals.controller';
import { GoalEntriesController } from './goal-entries.controller';
import { ClimbingModule } from '../climbing/climbing.module';
import { ClimbingSessionsSource } from '../climbing/sources/climbing-sessions.source';
import { ClimbingAscentsSource } from '../climbing/sources/climbing-ascents.source';
import { ClimbingMaxGradeSource } from '../climbing/sources/climbing-max-grade.source';
import { TrainingModule } from '../training/training.module';
import { TrainingQualifiedDaysSource } from '../training/sources/training-qualified-days.source';

@Module({
  imports: [ClimbingModule, TrainingModule],
  controllers: [GoalsController, GoalEntriesController],
  providers: [
    ManualSource,
    ManualEntryService,
    GoalContributionsService,
    OwnedGoalLookup,
    GoalsService,
    ContributionSourceRegistry,
    // Strategy list injected into the registry. Modules own their sources and
    // export them (here: climbing, training); GoalsModule wires them into the registry.
    {
      provide: CONTRIBUTION_SOURCES,
      useFactory: (
        manual: ManualSource,
        climbingSessions: ClimbingSessionsSource,
        climbingAscents: ClimbingAscentsSource,
        climbingMaxGrade: ClimbingMaxGradeSource,
        trainingQualifiedDays: TrainingQualifiedDaysSource,
      ) => [
        manual,
        climbingSessions,
        climbingAscents,
        climbingMaxGrade,
        trainingQualifiedDays,
      ],
      inject: [
        ManualSource,
        ClimbingSessionsSource,
        ClimbingAscentsSource,
        ClimbingMaxGradeSource,
        TrainingQualifiedDaysSource,
      ],
    },
  ],
})
export class GoalsModule {}
