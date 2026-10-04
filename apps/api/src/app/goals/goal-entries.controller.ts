import {
  BadRequestException,
  Body,
  Controller,
  Param,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { GoalsService } from './goals.service';
import { ManualEntryService } from './manual-entry.service';
import { CreateEntryDto, validateCreateEntry } from './goal-entries.dto';

/**
 * Per-goal history: manual entries and contributions (#48, #49). Lives apart
 * from `GoalsController`, which owns the goal definition itself.
 */
@Controller('goals/:id')
export class GoalEntriesController {
  constructor(
    private readonly goals: GoalsService,
    private readonly entries: ManualEntryService,
  ) {}

  /** Add a manual entry — only for goals whose source is `manual`. */
  @Post('entries')
  async addEntry(
    @CurrentUser() userId: string,
    @Param('id') id: string,
    @Body() dto: CreateEntryDto,
  ): Promise<{ id: string }> {
    validateCreateEntry(dto);
    const sourceKey = await this.goals.findSourceKey(userId, id);
    if (sourceKey !== 'manual') {
      throw new BadRequestException(
        'Manual entries are only allowed for goals with the manual source',
      );
    }
    const entry = await this.entries.create(userId, id, dto);
    return { id: entry.id };
  }
}
