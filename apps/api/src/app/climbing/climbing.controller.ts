import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { ClimbingService } from './climbing.service';
import {
  CreateGradeScaleDto,
  CreateSessionDto,
  validateCreateGradeScale,
  validateCreateSession,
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

  /** List the user's climbing sessions, newest first. */
  @Get('sessions')
  async listSessions(@CurrentUser() userId: string) {
    return this.climbing.listSessions(userId);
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
}
