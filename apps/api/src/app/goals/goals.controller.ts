import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { goalYearOf, type GoalView } from '@lifehub/domain';
import { CurrentUser } from '../auth/current-user.decorator';
import { GoalsService } from './goals.service';
import { ContributionSourceRegistry } from './contribution-source.registry';
import {
  type CreateGoalDto,
  type UpdateGoalDto,
  validateCreateGoal,
  validateUpdateGoal,
} from './goals.dto';

@Controller('goals')
export class GoalsController {
  constructor(
    private readonly goals: GoalsService,
    private readonly registry: ContributionSourceRegistry,
  ) {}

  /**
   * Create a goal for the current or next year. Validates the target, the
   * shape allowed by the source and the source's existence.
   */
  @Post()
  async create(
    @CurrentUser() userId: string,
    @Body() dto: CreateGoalDto,
  ): Promise<{ id: string }> {
    validateCreateGoal(dto, this.goals.now());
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

  /** The goals of one year (default: the current year, Polish time). */
  @Get()
  async list(
    @CurrentUser() userId: string,
    @Query('year') year?: string,
    @Query('asOf') asOf?: string,
  ): Promise<GoalView[]> {
    return this.goals.list(
      userId,
      this.resolveYear(year),
      this.resolveAsOf(asOf),
    );
  }

  /** A single goal with its definition, editability and state. */
  @Get(':id')
  async getOne(
    @CurrentUser() userId: string,
    @Param('id') id: string,
    @Query('asOf') asOf?: string,
  ): Promise<GoalView> {
    return this.goals.getView(userId, id, this.resolveAsOf(asOf));
  }

  /** Edit a goal's definition — only while the goal is `OPEN`. */
  @Patch(':id')
  async update(
    @CurrentUser() userId: string,
    @Param('id') id: string,
    @Body() dto: UpdateGoalDto,
  ): Promise<GoalView> {
    validateUpdateGoal(dto);
    return this.goals.updateGoal(userId, id, dto);
  }

  /** Delete a goal and its manual entries — while `OPEN` or `GRACE`. */
  @Delete(':id')
  @HttpCode(204)
  async remove(
    @CurrentUser() userId: string,
    @Param('id') id: string,
  ): Promise<void> {
    await this.goals.deleteGoal(userId, id);
  }

  /** Parses the optional `year` query, defaulting to the current goal year. */
  private resolveYear(year?: string): number {
    if (year === undefined) return goalYearOf(this.goals.now());
    if (!/^\d{4}$/.test(year)) {
      throw new BadRequestException('year must be a four-digit year');
    }
    return Number(year);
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
