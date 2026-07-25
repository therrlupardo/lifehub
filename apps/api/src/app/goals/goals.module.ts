import { Module } from '@nestjs/common';
import { CONTRIBUTION_SOURCES } from './contribution-source';
import { ContributionSourceRegistry } from './contribution-source.registry';
import { ManualSource } from './sources/manual.source';
import { ManualEntryService } from './manual-entry.service';
import { GoalsService } from './goals.service';
import { GoalsController } from './goals.controller';

@Module({
  controllers: [GoalsController],
  providers: [
    ManualSource,
    ManualEntryService,
    GoalsService,
    ContributionSourceRegistry,
    // Strategy list injected into the registry. Future modules (climbing,
    // books, ...) will append their own sources here.
    {
      provide: CONTRIBUTION_SOURCES,
      useFactory: (manual: ManualSource) => [manual],
      inject: [ManualSource],
    },
  ],
})
export class GoalsModule {}
