import { BadRequestException } from '@nestjs/common';
import {
  calendarDaysBetween,
  isCalendarDay,
  MAX_DAY_RANGE_LENGTH,
  type CreateTaskRequest,
  type RecurringTaskRequest,
  type ReorderTasksRequest,
  type TaskStatus,
  type UpdateRecurringTaskRequest,
  type UpdateTaskRequest,
} from '@lifehub/domain';
import {
  assertNotEmpty,
  assertObject,
  assertOnlyFields,
  assertRhythm,
} from '../common/body-validation.util';

/** Request body for adding a one-off Zadanie (wire contract: `CreateTaskRequest`). */
export type CreateTaskDto = CreateTaskRequest;

/** Request body for editing a Zadanie (wire contract: `UpdateTaskRequest`). */
export type UpdateTaskDto = UpdateTaskRequest;

/** Request body for reordering a day (wire contract: `ReorderTasksRequest`). */
export type ReorderTasksDto = ReorderTasksRequest;

/** Request body for creating a Zadanie cykliczne (wire contract: `RecurringTaskRequest`). */
export type CreateRecurringTaskDto = RecurringTaskRequest;

/** Request body for editing a Zadanie cykliczne (wire contract: `UpdateRecurringTaskRequest`). */
export type UpdateRecurringTaskDto = UpdateRecurringTaskRequest;

const MAX_TITLE_LENGTH = 200;
const MAX_NOTE_LENGTH = 2000;
const TASK_STATUSES: readonly TaskStatus[] = ['todo', 'done', 'skipped'];

const TASK_FIELDS: ReadonlySet<string> = new Set(['title', 'note']);
const TASK_UPDATE_FIELDS: ReadonlySet<string> = new Set([
  'title',
  'note',
  'status',
]);
const REORDER_FIELDS: ReadonlySet<string> = new Set(['taskIds']);
const RECURRING_TASK_FIELDS: ReadonlySet<string> = new Set([
  'title',
  'note',
  'rhythm',
  'active',
]);

// region field assertions

function assertTitle(title: unknown): void {
  if (typeof title !== 'string' || !title.trim()) {
    throw new BadRequestException('title is required');
  }
  if (title.trim().length > MAX_TITLE_LENGTH) {
    throw new BadRequestException(
      `title must be at most ${MAX_TITLE_LENGTH} characters`,
    );
  }
}

function assertNote(note: unknown): void {
  if (note === null) return;
  if (typeof note !== 'string') {
    throw new BadRequestException('note must be a string or null');
  }
  if (note.length > MAX_NOTE_LENGTH) {
    throw new BadRequestException(
      `note must be at most ${MAX_NOTE_LENGTH} characters`,
    );
  }
}

function assertActive(active: unknown): void {
  if (typeof active !== 'boolean') {
    throw new BadRequestException('active must be a boolean');
  }
}

// endregion

// region days

/** Validates a `:date` path segment — an existing calendar day `YYYY-MM-DD`. */
export function validateDay(day: unknown, name = 'date'): void {
  if (typeof day !== 'string' || !isCalendarDay(day)) {
    throw new BadRequestException(`${name} must be a calendar day YYYY-MM-DD`);
  }
}

/** Validates `?from=&to=` of the day axis — ordered and at most two months long. */
export function validateDayRange(from: unknown, to: unknown): void {
  validateDay(from, 'from');
  validateDay(to, 'to');
  const length = calendarDaysBetween(from as string, to as string) + 1;
  if (length < 1) {
    throw new BadRequestException('from must not be after to');
  }
  if (length > MAX_DAY_RANGE_LENGTH) {
    throw new BadRequestException(
      `a range spans at most ${MAX_DAY_RANGE_LENGTH} days`,
    );
  }
}

// endregion

// region tasks

/** Validates adding a one-off Zadanie: a title and an optional note. */
export function validateCreateTask(dto: CreateTaskDto): void {
  assertObject(dto);
  assertOnlyFields(dto, TASK_FIELDS);
  assertTitle(dto.title);
  if (dto.note !== undefined) assertNote(dto.note);
}

/** Validates a Zadanie PATCH — at least one known field, each valid. */
export function validateUpdateTask(dto: UpdateTaskDto): void {
  assertObject(dto);
  assertNotEmpty(dto);
  assertOnlyFields(dto, TASK_UPDATE_FIELDS);
  if (dto.title !== undefined) assertTitle(dto.title);
  if (dto.note !== undefined) assertNote(dto.note);
  if (dto.status !== undefined && !TASK_STATUSES.includes(dto.status)) {
    throw new BadRequestException(
      `status must be one of ${TASK_STATUSES.join(', ')}`,
    );
  }
}

/** Validates a reorder body — a list of distinct task ids. */
export function validateReorderTasks(dto: ReorderTasksDto): void {
  assertObject(dto);
  assertOnlyFields(dto, REORDER_FIELDS);
  const { taskIds } = dto;
  if (
    !Array.isArray(taskIds) ||
    !taskIds.every((id) => typeof id === 'string' && id.length > 0) ||
    new Set(taskIds).size !== taskIds.length
  ) {
    throw new BadRequestException('taskIds must be a list of distinct ids');
  }
}

// endregion

// region recurring tasks

/** Validates a Zadanie cykliczne: title, Rytm, optional note and active flag. */
export function validateCreateRecurringTask(dto: CreateRecurringTaskDto): void {
  assertObject(dto);
  assertOnlyFields(dto, RECURRING_TASK_FIELDS);
  assertTitle(dto.title);
  assertRhythm(dto.rhythm);
  if (dto.note !== undefined) assertNote(dto.note);
  if (dto.active !== undefined) assertActive(dto.active);
}

/** Validates a Zadanie cykliczne PATCH — at least one known field, each valid. */
export function validateUpdateRecurringTask(dto: UpdateRecurringTaskDto): void {
  assertObject(dto);
  assertNotEmpty(dto);
  assertOnlyFields(dto, RECURRING_TASK_FIELDS);
  if (dto.title !== undefined) assertTitle(dto.title);
  if (dto.rhythm !== undefined) assertRhythm(dto.rhythm);
  if (dto.note !== undefined) assertNote(dto.note);
  if (dto.active !== undefined) assertActive(dto.active);
}

// endregion
