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
    // Lista strategii wstrzykiwana do rejestru. Kolejne moduły (wspinaczka,
    // książki, ...) dopiszą tu swoje źródła.
    {
      provide: CONTRIBUTION_SOURCES,
      useFactory: (manual: ManualSource) => [manual],
      inject: [ManualSource],
    },
  ],
})
export class GoalsModule {}
