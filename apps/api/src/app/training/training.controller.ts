import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import type { TrainingStreakView } from '@lifehub/domain';
import { TrainingService } from './training.service';
import { TrainingStreakService } from './training-streak.service';
import {
  CreateSessionDto,
  ExerciseRequestDto,
  parseBodyPartQuery,
  parseTrainingTypeQuery,
  RoutineRequestDto,
  UpdateSessionDto,
  validateCreateExercise,
  validateCreateSession,
  validateRoutineRequest,
  validateUpdateExercise,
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

  /** The global exercise library, optionally filtered by name (`?search=`,
   * case- and diacritics-insensitive), body part (`?bodyPart=`) and routine
   * type (`?type=`). */
  @Get('exercises')
  async listExercises(
    @Query('search') search?: string,
    @Query('bodyPart') bodyPart?: string,
    @Query('type') type?: string,
  ) {
    return this.training.listExercises({
      search: search?.trim() || undefined,
      bodyPart: parseBodyPartQuery(bodyPart),
      type: parseTrainingTypeQuery(type),
    });
  }

  /** Adds a custom exercise (name, training types, optional description,
   * body parts and help link). */
  @Post('exercises')
  async createExercise(@Body() dto: ExerciseRequestDto) {
    validateCreateExercise(dto);
    return this.training.createExercise(dto);
  }

  /** Patches an exercise's name, description, help link and/or tags. */
  @Patch('exercises/:id')
  async updateExercise(
    @Param('id') id: string,
    @Body() dto: Partial<ExerciseRequestDto>,
  ) {
    validateUpdateExercise(dto);
    return this.training.updateExercise(id, dto);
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

  /** Creates a routine owned by the user. */
  @Post('routines')
  async createRoutine(
    @CurrentUser() userId: string,
    @Body() dto: RoutineRequestDto,
  ) {
    validateRoutineRequest(dto);
    return this.training.createRoutine(userId, dto);
  }

  /** Replaces a routine's name, type and ordered items (shared templates too). */
  @Put('routines/:id')
  async replaceRoutine(
    @CurrentUser() userId: string,
    @Param('id') id: string,
    @Body() dto: RoutineRequestDto,
  ) {
    validateRoutineRequest(dto);
    return this.training.replaceRoutine(userId, id, dto);
  }

  /** Deletes a routine — or archives it when it already has sessions. */
  @Delete('routines/:id')
  @HttpCode(204)
  async deleteRoutine(
    @CurrentUser() userId: string,
    @Param('id') id: string,
  ): Promise<void> {
    await this.training.deleteRoutine(userId, id);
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
