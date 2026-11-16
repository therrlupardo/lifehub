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
import type {
  CatchUpSuggestionView,
  DayPlanView,
  DaySummaryView,
  RecurringTaskView,
  TaskView,
} from '@lifehub/domain';
import { CurrentUser } from '../auth/current-user.decorator';
import { CatchUpService } from './catch-up.service';
import {
  type CreateRecurringTaskDto,
  type CreateTaskDto,
  type ReorderTasksDto,
  type UpdateRecurringTaskDto,
  type UpdateTaskDto,
  validateCreateRecurringTask,
  validateCreateTask,
  validateDay,
  validateDayRange,
  validateReorderTasks,
  validateUpdateRecurringTask,
  validateUpdateTask,
} from './day-plan.dto';
import { DayPlanService } from './day-plan.service';
import { RecurringTasksService } from './recurring-tasks.service';

/** Plan dnia (#121): days, their Zadania, Zadania cykliczne and Nadrobienie. */
@Controller('day-plan')
export class DayPlanController {
  constructor(
    private readonly dayPlans: DayPlanService,
    private readonly recurringTasks: RecurringTasksService,
    private readonly catchUp: CatchUpService,
  ) {}

  // region days

  /** The day axis: `?from=YYYY-MM-DD&to=YYYY-MM-DD`, at most 62 days. */
  @Get('days')
  async listDays(
    @CurrentUser() userId: string,
    @Query('from') from: string,
    @Query('to') to: string,
  ): Promise<DaySummaryView[]> {
    validateDayRange(from, to);
    return this.dayPlans.listDays(userId, from, to);
  }

  @Get('days/:date')
  async getPlan(
    @CurrentUser() userId: string,
    @Param('date') date: string,
  ): Promise<DayPlanView> {
    validateDay(date);
    return this.dayPlans.getPlan(userId, date);
  }

  /** Makes the day's plan Ułożony (Wieczorne planowanie's confirmation). */
  @Post('days/:date/approve')
  @HttpCode(200)
  async approve(
    @CurrentUser() userId: string,
    @Param('date') date: string,
  ): Promise<DayPlanView> {
    validateDay(date);
    return this.dayPlans.approve(userId, date);
  }

  @Post('days/:date/tasks')
  async addTask(
    @CurrentUser() userId: string,
    @Param('date') date: string,
    @Body() dto: CreateTaskDto,
  ): Promise<TaskView> {
    validateDay(date);
    validateCreateTask(dto);
    return this.dayPlans.addTask(userId, date, dto);
  }

  @Put('days/:date/order')
  async reorder(
    @CurrentUser() userId: string,
    @Param('date') date: string,
    @Body() dto: ReorderTasksDto,
  ): Promise<DayPlanView> {
    validateDay(date);
    validateReorderTasks(dto);
    return this.dayPlans.reorder(userId, date, dto);
  }

  // endregion

  // region tasks

  @Patch('tasks/:id')
  async updateTask(
    @CurrentUser() userId: string,
    @Param('id') id: string,
    @Body() dto: UpdateTaskDto,
  ): Promise<TaskView> {
    validateUpdateTask(dto);
    return this.dayPlans.updateTask(userId, id, dto);
  }

  @Delete('tasks/:id')
  @HttpCode(204)
  async removeTask(
    @CurrentUser() userId: string,
    @Param('id') id: string,
  ): Promise<void> {
    await this.dayPlans.removeTask(userId, id);
  }

  // endregion

  // region catch-up

  /** Nadrobienie suggestions for planning `date`. */
  @Get('days/:date/catch-up')
  async catchUpSuggestions(
    @CurrentUser() userId: string,
    @Param('date') date: string,
  ): Promise<CatchUpSuggestionView[]> {
    validateDay(date);
    return this.catchUp.suggestions(userId, date);
  }

  /** Adds a copy of the suggested Zadanie to `date`. */
  @Post('days/:date/catch-up/:taskId/accept')
  async acceptCatchUp(
    @CurrentUser() userId: string,
    @Param('date') date: string,
    @Param('taskId') taskId: string,
  ): Promise<TaskView> {
    validateDay(date);
    return this.catchUp.accept(userId, date, taskId);
  }

  @Post('days/:date/catch-up/:taskId/dismiss')
  @HttpCode(204)
  async dismissCatchUp(
    @CurrentUser() userId: string,
    @Param('date') date: string,
    @Param('taskId') taskId: string,
  ): Promise<void> {
    validateDay(date);
    await this.catchUp.dismiss(userId, date, taskId);
  }

  // endregion

  // region recurring tasks

  @Get('recurring-tasks')
  async listRecurringTasks(
    @CurrentUser() userId: string,
  ): Promise<RecurringTaskView[]> {
    return this.recurringTasks.list(userId);
  }

  @Post('recurring-tasks')
  async createRecurringTask(
    @CurrentUser() userId: string,
    @Body() dto: CreateRecurringTaskDto,
  ): Promise<RecurringTaskView> {
    validateCreateRecurringTask(dto);
    return this.recurringTasks.create(userId, dto);
  }

  @Patch('recurring-tasks/:id')
  async updateRecurringTask(
    @CurrentUser() userId: string,
    @Param('id') id: string,
    @Body() dto: UpdateRecurringTaskDto,
  ): Promise<RecurringTaskView> {
    validateUpdateRecurringTask(dto);
    return this.recurringTasks.update(userId, id, dto);
  }

  @Delete('recurring-tasks/:id')
  @HttpCode(204)
  async removeRecurringTask(
    @CurrentUser() userId: string,
    @Param('id') id: string,
  ): Promise<void> {
    await this.recurringTasks.remove(userId, id);
  }

  // endregion
}
