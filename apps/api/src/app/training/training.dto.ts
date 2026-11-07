import { BadRequestException } from '@nestjs/common';
import { isTrainingType, type TrainingType } from '@lifehub/domain';
import { isValidDate } from '../common/date.util';

/** Request body for creating a training session. */
export interface CreateSessionDto {
  routineId: string;
  startedAt: string; // full ISO datetime
}

/** Request body for updating a training session (owner only). */
export interface UpdateSessionDto {
  itemsDone?: string[];
  notes?: string;
}

/**
 * The optional `?type=` query of a training endpoint: a training type, or
 * `undefined` (absent or empty) for every type.
 */
export function parseTrainingTypeQuery(
  type: string | undefined,
): TrainingType | undefined {
  if (type === undefined || type === '') return undefined;
  if (!isTrainingType(type)) {
    throw new BadRequestException('type must be stretching|strength|hangboard');
  }
  return type;
}

/** Validates a session creation request. */
export function validateCreateSession(dto: CreateSessionDto): void {
  if (!dto.routineId?.trim())
    throw new BadRequestException('routineId is required');
  if (!isValidDate(dto.startedAt))
    throw new BadRequestException('startedAt must be a valid ISO date');
}

/** Validates a session update request — at least one field, correct shapes. */
export function validateUpdateSession(dto: UpdateSessionDto): void {
  if (dto.itemsDone === undefined && dto.notes === undefined)
    throw new BadRequestException(
      'at least one of itemsDone or notes is required',
    );
  if (dto.itemsDone !== undefined) {
    if (
      !Array.isArray(dto.itemsDone) ||
      !dto.itemsDone.every((id) => typeof id === 'string')
    )
      throw new BadRequestException('itemsDone must be a string array');
  }
  if (dto.notes !== undefined && typeof dto.notes !== 'string')
    throw new BadRequestException('notes must be a string');
}

/** An exercise as returned by the API. */
export interface ExerciseDto {
  id: string;
  name: string;
  description: string;
  media: string[];
}

/** A routine item enriched with its exercise, as returned by the API. */
export interface RoutineItemDto {
  id: string;
  order: number;
  sets: number;
  durationS: number | null;
  reps: number | null;
  restS: number;
  loadKg: number | null;
  exercise: ExerciseDto;
}

/** A routine enriched with its ordered, exercise-enriched items. */
export interface RoutineDto {
  id: string;
  name: string;
  type: string;
  items: RoutineItemDto[];
}

/** A training session as returned by the API, with derived `complete`. */
export interface TrainingSessionDto {
  id: string;
  routineId: string;
  startedAt: string; // ISO
  itemsDone: string[];
  notes: string | null;
  complete: boolean;
}
