// Polish labels for a daily habit's streak and attendance (#19), shared by the
// streak tile, the training player and attendance goals.

/** "1 dzień", "2 dni", "37 dni" — Polish "day" only changes for exactly one. */
export function dayCountLabel(days: number): string {
  return days === 1 ? '1 dzień' : `${days} dni`;
}

/**
 * Attendance as a whole percent, rounded down so 94.9% never reads as a met
 * 95% target, e.g. "87%"; "—" before the first counted day.
 */
export function attendancePercentLabel(
  qualifiedDays: number,
  elapsedDays: number,
): string {
  if (elapsedDays <= 0) return '—';
  // Multiply first: integer division stays exact (57/100 → 57%, not 56%).
  return `${Math.floor((qualifiedDays * 100) / elapsedDays)}%`;
}

/** Qualified over elapsed days, e.g. "312/358 dni". */
export function attendanceDaysLabel(
  qualifiedDays: number,
  elapsedDays: number,
): string {
  return `${qualifiedDays}/${elapsedDays} dni`;
}
