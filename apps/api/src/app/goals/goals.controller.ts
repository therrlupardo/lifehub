import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import type { GoalState } from '@lifehub/domain';
import { CurrentUser } from '../auth/current-user.decorator';
import { GoalsService } from './goals.service';
import { ManualEntryService } from './manual-entry.service';
import { ContributionSourceRegistry } from './contribution-source.registry';
import {
  CreateEntryDto,
  CreateGoalDto,
  validateCreateEntry,
  validateCreateGoal,
} from './goals.dto';

@Controller('goals')
export class GoalsController {
  constructor(
    private readonly goals: GoalsService,
    private readonly entries: ManualEntryService,
    private readonly registry: ContributionSourceRegistry,
  ) {}

  /** Utwórz cel. Waliduje kształt targetu i istnienie źródła. */
  @Post()
  async create(
    @CurrentUser() userId: string,
    @Body() dto: CreateGoalDto,
  ): Promise<{ id: string }> {
    validateCreateGoal(dto);
    if (!this.registry.has(dto.sourceKey)) {
      throw new BadRequestException(`Nieznane źródło: ${dto.sourceKey}`);
    }
    const source = this.registry.get(dto.sourceKey);
    if (dto.targetKind === 'CALENDAR' && !source.qualifyingDays) {
      throw new BadRequestException(
        `Źródło ${dto.sourceKey} nie obsługuje celu CALENDAR`,
      );
    }
    const goal = await this.goals.createGoal(userId, dto);
    return { id: goal.id };
  }

  /** Lista celów wraz z policzonym stanem. */
  @Get()
  list(
    @CurrentUser() userId: string,
    @Query('asOf') asOf?: string,
  ): Promise<Array<{ id: string; name: string; state: GoalState }>> {
    return this.goals.list(userId, asOf ?? this.goals.today());
  }

  /** Stan pojedynczego celu. */
  @Get(':id')
  getOne(
    @CurrentUser() userId: string,
    @Param('id') id: string,
    @Query('asOf') asOf?: string,
  ): Promise<GoalState> {
    return this.goals.getState(userId, id, asOf ?? this.goals.today());
  }

  /** Dodaj wpis ręczny — tylko dla celów o źródle `manual`. */
  @Post(':id/entries')
  async addEntry(
    @CurrentUser() userId: string,
    @Param('id') id: string,
    @Body() dto: CreateEntryDto,
  ): Promise<{ id: string }> {
    validateCreateEntry(dto);
    const sourceKey = await this.goals.findSourceKey(userId, id);
    if (sourceKey !== 'manual') {
      throw new BadRequestException('Wpisy ręczne tylko dla celów o źródle manual');
    }
    const entry = await this.entries.create(userId, id, dto);
    return { id: entry.id };
  }
}
