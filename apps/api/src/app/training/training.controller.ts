import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import type { TrainingStreakView } from '@lifehub/domain';
import { TrainingService } from './training.service';
import { TrainingStreakService } from './training-streak.service';
import {
  CreateSessionDto,
  parseTrainingTypeQuery,
  UpdateSessionDto,
  validateCreateSession,
  validateUpdateSession,
} from './training.dto';

@Controller('training')
export class TrainingController {
  constructor(
    private readonly training: TrainingService,
    private readonly streaks: TrainingStreakService,
  ) {}

  /**
   * The live home-training streak: a day counts once any training was fully
   * completed, or only trainings of `?type=` when given.
   */
  @Get('streak')
  async streak(
    @CurrentUser() userId: string,
    @Query('type') type?: string,
  ): Promise<TrainingStreakView> {
    return this.streaks.streak(userId, parseTrainingTypeQuery(type));
  }

  /** The global exercise library. */
  @Get('exercises')
  async listExercises() {
    return this.training.listExercises();
  }

  /** The user's routines, each enriched with ordered, exercise-enriched items. */
  @Get('routines')
  async listRoutines(@CurrentUser() userId: string) {
    return this.training.listRoutines(userId);
  }

  /** A single routine, enriched, owner-scoped. */
  @Get('routines/:id')
  async getRoutine(@CurrentUser() userId: string, @Param('id') id: string) {
    return this.training.getRoutine(userId, id);
  }

  /** The user's sessions, newest first, optionally filtered by routine/date range. */
  @Get('sessions')
  async listSessions(
    @CurrentUser() userId: string,
    @Query('routineId') routineId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.training.listSessions(userId, {
      routineId: routineId || undefined,
      from: from ? new Date(from) : undefined,
      to: to ? new Date(to) : undefined,
    });
  }

  /** Starts a training session for one of the user's routines. */
  @Post('sessions')
  async createSession(
    @CurrentUser() userId: string,
    @Body() dto: CreateSessionDto,
  ) {
    validateCreateSession(dto);
    return this.training.createSession(userId, dto);
  }

  /** Checks off items and/or sets notes on a session; owner only. */
  @Patch('sessions/:id')
  async updateSession(
    @CurrentUser() userId: string,
    @Param('id') id: string,
    @Body() dto: UpdateSessionDto,
  ) {
    validateUpdateSession(dto);
    return this.training.updateSession(userId, id, dto);
  }
}
