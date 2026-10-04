import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import type { ContributionView, ManualEntryView } from '@lifehub/domain';
import { CurrentUser } from '../auth/current-user.decorator';
import { ManualEntryService } from './manual-entry.service';
import { GoalContributionsService } from './goal-contributions.service';
import type { CreateEntryDto } from './goal-entries.dto';

/**
 * Per-goal history: manual entries and contributions (#48, #49). Lives apart
 * from `GoalsController`, which owns the goal definition itself.
 */
@Controller('goals/:id')
export class GoalEntriesController {
  constructor(
    private readonly entries: ManualEntryService,
    private readonly contributions: GoalContributionsService,
  ) {}

  // region manual entries

  /** Entries of a manual goal, newest first. */
  @Get('entries')
  listEntries(
    @CurrentUser() userId: string,
    @Param('id') id: string,
  ): Promise<ManualEntryView[]> {
    return this.entries.list(userId, id);
  }

  /** Add a manual entry — only for goals whose source is `manual`. */
  @Post('entries')
  async addEntry(
    @CurrentUser() userId: string,
    @Param('id') id: string,
    @Body() dto: CreateEntryDto,
  ): Promise<{ id: string }> {
    const entry = await this.entries.create(userId, id, dto, new Date());
    return { id: entry.id };
  }

  @Patch('entries/:entryId')
  updateEntry(
    @CurrentUser() userId: string,
    @Param('id') id: string,
    @Param('entryId') entryId: string,
    @Body() dto: CreateEntryDto,
  ): Promise<ManualEntryView> {
    return this.entries.update(userId, id, entryId, dto, new Date());
  }

  @Delete('entries/:entryId')
  @HttpCode(204)
  async removeEntry(
    @CurrentUser() userId: string,
    @Param('id') id: string,
    @Param('entryId') entryId: string,
  ): Promise<void> {
    await this.entries.remove(userId, id, entryId, new Date());
  }

  // endregion

  /** The goal's contributions within its year, newest first. */
  @Get('contributions')
  listContributions(
    @CurrentUser() userId: string,
    @Param('id') id: string,
  ): Promise<ContributionView[]> {
    return this.contributions.list(userId, id);
  }
}
