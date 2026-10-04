import { BadRequestException } from '@nestjs/common';
import {
  creatableGoalYears,
  type CreateGoalRequest,
  type GoalShape,
  type UpdateGoalRequest,
} from '@lifehub/domain';

/** Request body for creating a goal (wire contract: `CreateGoalRequest`). */
export type CreateGoalDto = CreateGoalRequest;

/** Request body for editing a goal (wire contract: `UpdateGoalRequest`). */
export type UpdateGoalDto = UpdateGoalRequest;

// region shared rules

const SHAPES: readonly GoalShape[] = ['CUMULATIVE', 'THRESHOLD'];

/** Fields a PATCH may carry. Anything else is rejected. */
const UPDATABLE_FIELDS: ReadonlySet<string> = new Set<keyof UpdateGoalRequest>([
  'name',
  'params',
  'shape',
  'comparator',
  'targetValue',
]);

/** Fields forming the goal's identity (CONTEXT.md → "Cel roczny"). */
const IDENTITY_FIELDS: ReadonlySet<string> = new Set(['sourceKey', 'year']);

/**
 * Shapes a source allows (CONTEXT.md → "Kształt celu"): the shape follows the
 * source; only the manual source leaves the choice open.
 */
function allowedShapesFor(sourceKey: string): readonly GoalShape[] {
  switch (sourceKey) {
    case 'climbing.sessions':
    case 'climbing.ascents':
      return ['CUMULATIVE'];
    case 'climbing.maxGrade':
      return ['THRESHOLD'];
    case 'manual':
      return SHAPES;
    default:
      throw new BadRequestException(`Unknown source: ${sourceKey}`);
  }
}

/** Throws 400 when `shape` is not allowed for `sourceKey`. */
export function assertShapeMatchesSource(
  sourceKey: string,
  shape: GoalShape,
): void {
  const allowed = allowedShapesFor(sourceKey);
  if (!allowed.includes(shape)) {
    throw new BadRequestException(
      `Source ${sourceKey} only allows shape ${allowed.join('|')}`,
    );
  }
}

function assertName(name: unknown): void {
  if (typeof name !== 'string' || !name.trim()) {
    throw new BadRequestException('name is required');
  }
}

function assertShape(shape: unknown): void {
  if (shape !== 'CUMULATIVE' && shape !== 'THRESHOLD') {
    throw new BadRequestException('shape must be CUMULATIVE|THRESHOLD');
  }
}

function assertComparator(comparator: unknown): void {
  if (comparator !== 'GTE' && comparator !== 'LTE') {
    throw new BadRequestException('comparator must be GTE|LTE');
  }
}

function assertParams(params: unknown): void {
  if (
    params !== undefined &&
    (typeof params !== 'object' || params === null || Array.isArray(params))
  ) {
    throw new BadRequestException('params must be an object');
  }
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

// endregion

// region create

/**
 * Validates a create request at `now`: field shapes, target consistency with
 * its kind, the year window (current or next year, Polish time) and the shape
 * allowed by the source.
 */
export function validateCreateGoal(dto: CreateGoalDto, now: Date): void {
  assertName(dto.name);
  if (!Number.isInteger(dto.year)) {
    throw new BadRequestException('year must be an integer');
  }
  const creatableYears = creatableGoalYears(now);
  if (!creatableYears.includes(dto.year)) {
    throw new BadRequestException(
      `year must be one of ${creatableYears.join(', ')}`,
    );
  }
  assertShape(dto.shape);
  assertComparator(dto.comparator);
  assertParams(dto.params);
  switch (dto.targetKind) {
    case 'FIXED':
      if (!isFiniteNumber(dto.targetValue)) {
        throw new BadRequestException('FIXED requires targetValue');
      }
      break;
    case 'CALENDAR':
      if (!isFiniteNumber(dto.targetFactor)) {
        throw new BadRequestException('CALENDAR requires targetFactor');
      }
      break;
    default:
      throw new BadRequestException('targetKind must be FIXED|CALENDAR');
  }
  assertShapeMatchesSource(dto.sourceKey, dto.shape);
}

// endregion

// region update

/**
 * Validates the structure of a PATCH body. The goal's identity (source, year)
 * never changes, so those fields — and any unknown one — are rejected.
 * Cross-field rules against the stored goal live in `GoalsService`.
 */
export function validateUpdateGoal(dto: UpdateGoalDto): void {
  if (typeof dto !== 'object' || dto === null || Array.isArray(dto)) {
    throw new BadRequestException('body must be an object');
  }
  for (const field of Object.keys(dto)) {
    if (IDENTITY_FIELDS.has(field)) {
      throw new BadRequestException(
        `${field} is part of the goal's identity and cannot be changed — create a new goal instead`,
      );
    }
    if (!UPDATABLE_FIELDS.has(field)) {
      throw new BadRequestException(`${field} cannot be updated`);
    }
  }
  if (dto.name !== undefined) assertName(dto.name);
  if (dto.shape !== undefined) assertShape(dto.shape);
  if (dto.comparator !== undefined) assertComparator(dto.comparator);
  assertParams(dto.params);
  if (dto.targetValue !== undefined && !isFiniteNumber(dto.targetValue)) {
    throw new BadRequestException('targetValue must be a finite number');
  }
}

// endregion
