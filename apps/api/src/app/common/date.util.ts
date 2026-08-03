/** True when `value` parses to a valid `Date` (used for ISO datetime DTO fields). */
export const isValidDate = (value: string): boolean =>
  !Number.isNaN(new Date(value ?? '').getTime());
