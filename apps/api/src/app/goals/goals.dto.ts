import { BadRequestException } from '@nestjs/common';
import { Comparator, GoalShape, TargetKind } from '@lifehub/database';

/** Request body for creating a goal. */
export interface CreateGoalDto {
  name: string;
  year: number;
  sourceKey: string;
  params?: Record<string, unknown>;
  shape: GoalShape;
  comparator: Comparator;
  targetKind: TargetKind;
  targetValue?: number; // required for FIXED
  targetFactor?: number; // required for CALENDAR
}

/** Request body for adding a manual entry. `eventDate` is a full ISO datetime. */
export interface CreateEntryDto {
  eventDate: string;
  value: number;
  note?: string;
}

/** Minimal goal validation — target consistency with its kind. */
export function validateCreateGoal(dto: CreateGoalDto): void {
  if (!dto.name?.trim()) throw new BadRequestException('name is required');
  if (!Number.isInteger(dto.year))
    throw new BadRequestException('year must be an integer');
  if (dto.shape !== 'CUMULATIVE' && dto.shape !== 'THRESHOLD')
    throw new BadRequestException('shape must be CUMULATIVE|THRESHOLD');
  if (dto.comparator !== 'GTE' && dto.comparator !== 'LTE')
    throw new BadRequestException('comparator must be GTE|LTE');
  if (dto.targetKind !== 'FIXED' && dto.targetKind !== 'CALENDAR')
    throw new BadRequestException('targetKind must be FIXED|CALENDAR');
  if (dto.targetKind === 'FIXED' && typeof dto.targetValue !== 'number')
    throw new BadRequestException('FIXED requires targetValue');
  if (dto.targetKind === 'CALENDAR' && typeof dto.targetFactor !== 'number')
    throw new BadRequestException('CALENDAR requires targetFactor');
}

/** Minimal manual-entry validation. */
export function validateCreateEntry(dto: CreateEntryDto): void {
  if (Number.isNaN(new Date(dto.eventDate ?? '').getTime()))
    throw new BadRequestException('eventDate must be a valid ISO date');
  if (typeof dto.value !== 'number')
    throw new BadRequestException('value must be a number');
}
