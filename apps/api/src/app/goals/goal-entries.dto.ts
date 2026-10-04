import { BadRequestException } from '@nestjs/common';

/** Request body for adding a manual entry. `eventDate` is a full ISO datetime. */
export interface CreateEntryDto {
  eventDate: string;
  value: number;
  note?: string;
}

/** Minimal manual-entry validation. */
export function validateCreateEntry(dto: CreateEntryDto): void {
  if (Number.isNaN(new Date(dto.eventDate ?? '').getTime()))
    throw new BadRequestException('eventDate must be a valid ISO date');
  if (typeof dto.value !== 'number')
    throw new BadRequestException('value must be a number');
}
