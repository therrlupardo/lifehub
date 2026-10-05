import { BadRequestException } from '@nestjs/common';
import {
  goalCalendarDay,
  goalYearOf,
  type ManualEntryRequest,
} from '@lifehub/domain';

/** `POST` / `PATCH /api/goals/:id/entries[/:entryId]` body (untrusted). */
export type CreateEntryDto = ManualEntryRequest;

/** A manual entry that passed validation, normalized for storage. */
export interface ValidatedManualEntry {
  eventDate: Date;
  value: number;
  note: string | null;
}

const NOTE_MAX_LENGTH = 500;

/**
 * Validates a manual entry against the goal's year (CONTEXT.md → "Wpis
 * ręczny"): `eventDate` a valid ISO moment whose Polish-time year is
 * `goalYear`, `value` finite and non-zero (negatives are corrections), `note`
 * optional and at most 500 characters — trimmed, empty becomes `null`.
 */
export function validateManualEntry(
  dto: CreateEntryDto,
  goalYear: number,
): ValidatedManualEntry {
  if (typeof dto?.eventDate !== 'string') {
    throw new BadRequestException('eventDate must be a valid ISO date');
  }
  const eventDate = new Date(dto.eventDate);
  if (Number.isNaN(eventDate.getTime())) {
    throw new BadRequestException('eventDate must be a valid ISO date');
  }
  if (goalYearOf(eventDate) !== goalYear) {
    throw new BadRequestException(
      `eventDate must fall in the goal's year ${goalYear}`,
    );
  }
  if (typeof dto.value !== 'number' || !Number.isFinite(dto.value)) {
    throw new BadRequestException('value must be a finite number');
  }
  if (dto.value === 0) {
    throw new BadRequestException('value must not be zero');
  }
  return {
    // `eventDate` is a date-only column: store the Polish calendar day.
    eventDate: goalCalendarDay(eventDate),
    value: dto.value,
    note: normalizeNote(dto.note),
  };
}

/** Trims the note; an absent or blank note becomes `null`. */
function normalizeNote(note: unknown): string | null {
  if (note === undefined || note === null) return null;
  if (typeof note !== 'string') {
    throw new BadRequestException('note must be a string');
  }
  const trimmed = note.trim();
  if (trimmed.length > NOTE_MAX_LENGTH) {
    throw new BadRequestException(
      `note must be at most ${NOTE_MAX_LENGTH} characters`,
    );
  }
  return trimmed.length > 0 ? trimmed : null;
}
