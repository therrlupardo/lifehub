import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  CHART_GRANULARITIES,
  isChartGranularity,
  type GradeChartView,
} from '@lifehub/domain';
import { CurrentUser } from '../auth/current-user.decorator';
import { ClimbingService } from './climbing.service';
import {
  CreateGradeScaleDto,
  CreateSessionDto,
  validateCreateGradeScale,
  validateCreateSession,
  validateSessionRange,
} from './climbing.dto';

@Controller('climbing')
export class ClimbingController {
  constructor(private readonly climbing: ClimbingService) {}

  /** List the user's grade scales with their rungs. */
  @Get('scales')
  async listScales(@CurrentUser() userId: string) {
    return this.climbing.listScales(userId);
  }

  /** Create a custom grade scale. */
  @Post('scales')
  async createScale(
    @CurrentUser() userId: string,
    @Body() dto: CreateGradeScaleDto,
  ): Promise<{ id: string }> {
    validateCreateGradeScale(dto);
    const scale = await this.climbing.createScale(userId, dto);
    return { id: scale.id };
  }

  /**
   * One page of the user's sessions, newest first (enriched, cursor-paged),
   * optionally limited to Polish calendar days `from`…`to` inclusive (#95).
   */
  @Get('sessions')
  async listSessions(
    @CurrentUser() userId: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    validateSessionRange(from || undefined, to || undefined);
    const parsed = limit ? Number.parseInt(limit, 10) : undefined;
    return this.climbing.listSessions(userId, {
      cursor: cursor || undefined,
      limit: Number.isFinite(parsed) ? parsed : undefined,
      from: from || undefined,
      to: to || undefined,
    });
  }

  /** Session counts for the header (currently just this year's total). */
  @Get('stats')
  async sessionStats(
    @CurrentUser() userId: string,
  ): Promise<{ thisYear: number }> {
    return this.climbing.sessionStats(userId);
  }

  /** Grade progression chart (#51): ascents per grade per period on one scale. */
  @Get('stats/grades')
  async gradeChart(
    @CurrentUser() userId: string,
    @Query('granularity') granularity?: string,
    @Query('scaleId') scaleId?: string,
  ): Promise<GradeChartView> {
    const period = granularity || 'month';
    if (!isChartGranularity(period)) {
      throw new BadRequestException(
        `granularity must be ${CHART_GRANULARITIES.join('|')}`,
      );
    }
    return this.climbing.gradeChart(userId, period, scaleId || undefined);
  }

  /** Full detail of a single session. */
  @Get('sessions/:id')
  async getSession(@CurrentUser() userId: string, @Param('id') id: string) {
    return this.climbing.getSession(userId, id);
  }

  /** Create a climbing session (histogram or competition). */
  @Post('sessions')
  async createSession(
    @CurrentUser() userId: string,
    @Body() dto: CreateSessionDto,
  ): Promise<{ id: string }> {
    validateCreateSession(dto);
    const session = await this.climbing.createSession(userId, dto);
    return { id: session.id };
  }

  /** Replace a session's date, metadata and content (#94). */
  @Put('sessions/:id')
  async updateSession(
    @CurrentUser() userId: string,
    @Param('id') id: string,
    @Body() dto: CreateSessionDto,
  ): Promise<{ id: string }> {
    validateCreateSession(dto);
    const session = await this.climbing.updateSession(userId, id, dto);
    return { id: session.id };
  }

  /** Delete a session with its blocks and results (#94). */
  @Delete('sessions/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteSession(
    @CurrentUser() userId: string,
    @Param('id') id: string,
  ): Promise<void> {
    await this.climbing.deleteSession(userId, id);
  }
}
