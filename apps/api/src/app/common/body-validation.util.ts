import { BadRequestException } from '@nestjs/common';
import { isValidRhythm } from '@lifehub/domain';

/**
 * Request-body guards shared by the hand-written DTO validators. Each throws
 * `BadRequestException` with a message fit for the client.
 */

/** The body is a plain object. */
export function assertObject(dto: unknown): void {
  if (!dto || typeof dto !== 'object' || Array.isArray(dto)) {
    throw new BadRequestException('body must be an object');
  }
}

/** The body carries no field outside `allowed`. */
export function assertOnlyFields(
  dto: object,
  allowed: ReadonlySet<string>,
): void {
  const unknown = Object.keys(dto).filter((field) => !allowed.has(field));
  if (unknown.length) {
    throw new BadRequestException(`Unknown fields: ${unknown.join(', ')}`);
  }
}

/** A PATCH body changes at least one field. */
export function assertNotEmpty(dto: object): void {
  if (Object.keys(dto).length === 0) {
    throw new BadRequestException('at least one field is required');
  }
}

/** A well-formed Rytm (`isValidRhythm`). */
export function assertRhythm(rhythm: unknown): void {
  if (!isValidRhythm(rhythm)) {
    throw new BadRequestException(
      "rhythm must be { type: 'daily' }, { type: 'weekdays', weekdays: [0–6, …] } " +
        "or { type: 'monthDays', days: [1–31 | 'last', …] }",
    );
  }
}
