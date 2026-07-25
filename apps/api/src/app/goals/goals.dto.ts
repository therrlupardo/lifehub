import { BadRequestException } from '@nestjs/common';
import { Comparator, GoalShape, TargetKind } from '@lifehub/database';

/** Ciało żądania utworzenia celu. */
export interface CreateGoalDto {
  name: string;
  year: number;
  sourceKey: string;
  params?: Record<string, unknown>;
  shape: GoalShape;
  comparator: Comparator;
  targetKind: TargetKind;
  targetValue?: number; // wymagane dla FIXED
  targetFactor?: number; // wymagane dla CALENDAR
}

/** Ciało żądania dodania wpisu ręcznego. */
export interface CreateEntryDto {
  eventDate: string; // 'YYYY-MM-DD'
  value: number;
  note?: string;
}

const isoDate = /^\d{4}-\d{2}-\d{2}$/;

/** Minimalna walidacja celu — spójność targetu z jego rodzajem. */
export function validateCreateGoal(dto: CreateGoalDto): void {
  if (!dto.name?.trim()) throw new BadRequestException('name wymagane');
  if (!Number.isInteger(dto.year)) throw new BadRequestException('year musi być liczbą całkowitą');
  if (dto.shape !== 'CUMULATIVE' && dto.shape !== 'THRESHOLD')
    throw new BadRequestException('shape musi być CUMULATIVE|THRESHOLD');
  if (dto.comparator !== 'GTE' && dto.comparator !== 'LTE')
    throw new BadRequestException('comparator musi być GTE|LTE');
  if (dto.targetKind !== 'FIXED' && dto.targetKind !== 'CALENDAR')
    throw new BadRequestException('targetKind musi być FIXED|CALENDAR');
  if (dto.targetKind === 'FIXED' && typeof dto.targetValue !== 'number')
    throw new BadRequestException('FIXED wymaga targetValue');
  if (dto.targetKind === 'CALENDAR' && typeof dto.targetFactor !== 'number')
    throw new BadRequestException('CALENDAR wymaga targetFactor');
}

/** Minimalna walidacja wpisu ręcznego. */
export function validateCreateEntry(dto: CreateEntryDto): void {
  if (!isoDate.test(dto.eventDate ?? ''))
    throw new BadRequestException('eventDate musi być w formacie YYYY-MM-DD');
  if (typeof dto.value !== 'number') throw new BadRequestException('value musi być liczbą');
}
