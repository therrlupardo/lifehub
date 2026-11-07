import { BadRequestException } from '@nestjs/common';
import {
  BODY_PARTS,
  isBodyPart,
  isHttpUrl,
  isTrainingType,
  ROUTINE_LIMITS,
  type BodyPart,
  type ExerciseRequest,
  type RoutineItemRequest,
  type RoutineRequest,
  type TrainingType,
} from '@lifehub/domain';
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

// region routine & exercise editing

/** Request body of creating / replacing a routine (shared wire contract). */
export type RoutineRequestDto = RoutineRequest;

/** Request body of creating / patching an exercise (shared wire contract). */
export type ExerciseRequestDto = ExerciseRequest;

/** Validates a routine create / replace request: name, type and 1+ items. */
export function validateRoutineRequest(dto: RoutineRequestDto): void {
  assertName(dto?.name, 'name');
  if (!isTrainingType(dto.type))
    throw new BadRequestException('type must be stretching|strength|hangboard');
  if (!Array.isArray(dto.items) || dto.items.length === 0)
    throw new BadRequestException('items must be a non-empty array');
  if (dto.items.length > ROUTINE_LIMITS.items)
    throw new BadRequestException(
      `a routine has at most ${ROUTINE_LIMITS.items} items`,
    );
  dto.items.forEach((item, index) => validateRoutineItem(item, index));
  const ids = dto.items.flatMap((item) =>
    item.id === undefined ? [] : [item.id],
  );
  if (new Set(ids).size !== ids.length)
    throw new BadRequestException('item ids must be unique');
}

/** Validates an exercise creation request: a name, 1+ training types,
 * optional description / link / body parts. */
export function validateCreateExercise(dto: ExerciseRequestDto): void {
  assertName(dto?.name, 'name');
  if (dto.trainingTypes === undefined)
    throw new BadRequestException('trainingTypes is required');
  assertExerciseExtras(dto);
}

/** Validates an exercise patch: at least one field, each well-formed. */
export function validateUpdateExercise(dto: Partial<ExerciseRequestDto>): void {
  if (
    dto?.name === undefined &&
    dto?.description === undefined &&
    dto?.helpUrl === undefined &&
    dto?.trainingTypes === undefined &&
    dto?.bodyParts === undefined
  )
    throw new BadRequestException(
      'at least one of name, description, helpUrl, trainingTypes or bodyParts is required',
    );
  if (dto.name !== undefined) assertName(dto.name, 'name');
  assertExerciseExtras(dto);
}

/**
 * The optional `?bodyPart=` query of the exercise list: a body-part key, or
 * `undefined` (absent or empty) for every body part.
 */
export function parseBodyPartQuery(
  bodyPart: string | undefined,
): BodyPart | undefined {
  if (bodyPart === undefined || bodyPart === '') return undefined;
  if (!isBodyPart(bodyPart))
    throw new BadRequestException(
      `bodyPart must be one of ${BODY_PARTS.map((part) => part.key).join('|')}`,
    );
  return bodyPart;
}

function validateRoutineItem(item: RoutineItemRequest, index: number): void {
  const at = `items[${index}]`;
  if (typeof item !== 'object' || item === null)
    throw new BadRequestException(`${at} must be an object`);
  if (item.id !== undefined && (typeof item.id !== 'string' || !item.id.trim()))
    throw new BadRequestException(`${at}.id must be a non-empty string`);
  if (typeof item.exerciseId !== 'string' || !item.exerciseId.trim())
    throw new BadRequestException(`${at}.exerciseId is required`);
  assertIntegerIn(item.sets, ROUTINE_LIMITS.sets, `${at}.sets`);
  assertIntegerIn(item.restS, ROUTINE_LIMITS.restS, `${at}.restS`);
  const timed = item.durationS !== null && item.durationS !== undefined;
  const repBased = item.reps !== null && item.reps !== undefined;
  if (timed === repBased)
    throw new BadRequestException(
      `${at} needs exactly one of durationS or reps`,
    );
  if (timed)
    assertIntegerIn(
      item.durationS,
      ROUTINE_LIMITS.durationS,
      `${at}.durationS`,
    );
  else assertIntegerIn(item.reps, ROUTINE_LIMITS.reps, `${at}.reps`);
  if (item.loadKg !== null && item.loadKg !== undefined) {
    const { min, max } = ROUTINE_LIMITS.loadKg;
    if (
      typeof item.loadKg !== 'number' ||
      !Number.isFinite(item.loadKg) ||
      item.loadKg < min ||
      item.loadKg > max
    )
      throw new BadRequestException(
        `${at}.loadKg must be a number between ${min} and ${max}`,
      );
  }
}

function assertName(name: unknown, field: string): void {
  if (typeof name !== 'string' || !name.trim())
    throw new BadRequestException(`${field} is required`);
  if (name.trim().length > ROUTINE_LIMITS.nameLength)
    throw new BadRequestException(
      `${field} must be at most ${ROUTINE_LIMITS.nameLength} characters`,
    );
}

function assertIntegerIn(
  value: unknown,
  range: { min: number; max: number },
  field: string,
): void {
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < range.min ||
    value > range.max
  )
    throw new BadRequestException(
      `${field} must be an integer between ${range.min} and ${range.max}`,
    );
}

function assertUnique(values: readonly string[], field: string): void {
  if (new Set(values).size !== values.length)
    throw new BadRequestException(`${field} must not repeat a value`);
}

function assertExerciseExtras(dto: Partial<ExerciseRequestDto>): void {
  if (dto.description !== undefined) {
    if (typeof dto.description !== 'string')
      throw new BadRequestException('description must be a string');
    if (dto.description.length > ROUTINE_LIMITS.descriptionLength)
      throw new BadRequestException(
        `description must be at most ${ROUTINE_LIMITS.descriptionLength} characters`,
      );
  }
  if (dto.trainingTypes !== undefined) {
    if (
      !Array.isArray(dto.trainingTypes) ||
      dto.trainingTypes.length === 0 ||
      !dto.trainingTypes.every(isTrainingType)
    )
      throw new BadRequestException(
        'trainingTypes must be a non-empty array of stretching|strength|hangboard',
      );
    assertUnique(dto.trainingTypes, 'trainingTypes');
  }
  if (dto.bodyParts !== undefined) {
    if (!Array.isArray(dto.bodyParts) || !dto.bodyParts.every(isBodyPart))
      throw new BadRequestException(
        'bodyParts must be an array of body-part keys',
      );
    assertUnique(dto.bodyParts, 'bodyParts');
  }
  if (dto.helpUrl !== undefined && dto.helpUrl !== null) {
    if (typeof dto.helpUrl !== 'string')
      throw new BadRequestException('helpUrl must be a string or null');
    const url = dto.helpUrl.trim();
    if (url !== '' && !isHttpUrl(url))
      throw new BadRequestException('helpUrl must be an http(s) URL');
    if (url.length > ROUTINE_LIMITS.helpUrlLength)
      throw new BadRequestException(
        `helpUrl must be at most ${ROUTINE_LIMITS.helpUrlLength} characters`,
      );
  }
}

// endregion

/** An exercise as returned by the API. */
export interface ExerciseDto {
  id: string;
  name: string;
  description: string;
  bodyParts: BodyPart[];
  trainingTypes: TrainingType[];
  helpUrl: string | null;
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
