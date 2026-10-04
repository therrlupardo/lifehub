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
import { ContributionSourceRegistry } from './contribution-source.registry';
import { CreateGoalDto, validateCreateGoal } from './goals.dto';

@Controller('goals')
export class GoalsController {
  constructor(
    private readonly goals: GoalsService,
    private readonly registry: ContributionSourceRegistry,
  ) {}

  /** Create a goal. Validates target shape and source existence. */
  @Post()
  async create(
    @CurrentUser() userId: string,
    @Body() dto: CreateGoalDto,
  ): Promise<{ id: string }> {
    validateCreateGoal(dto);
    if (!this.registry.has(dto.sourceKey)) {
      throw new BadRequestException(`Unknown source: ${dto.sourceKey}`);
    }
    const source = this.registry.get(dto.sourceKey);
    if (dto.targetKind === 'CALENDAR' && !source.qualifyingDays) {
      throw new BadRequestException(
        `Source ${dto.sourceKey} does not support CALENDAR goals`,
      );
    }
    const goal = await this.goals.createGoal(userId, dto);
    return { id: goal.id };
  }

  /** List goals together with their computed state. */
  @Get()
  async list(
    @CurrentUser() userId: string,
    @Query('asOf') asOf?: string,
  ): Promise<Array<{ id: string; name: string; state: GoalState }>> {
    return this.goals.list(userId, this.resolveAsOf(asOf));
  }

  /** State of a single goal. */
  @Get(':id')
  async getOne(
    @CurrentUser() userId: string,
    @Param('id') id: string,
    @Query('asOf') asOf?: string,
  ): Promise<GoalState> {
    return this.goals.getState(userId, id, this.resolveAsOf(asOf));
  }

  /** Parses the optional `asOf` query into a Date, defaulting to now. */
  private resolveAsOf(asOf?: string): Date {
    if (asOf === undefined) return this.goals.now();
    const date = new Date(asOf);
    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException('asOf must be a valid ISO date');
    }
    return date;
  }
}
