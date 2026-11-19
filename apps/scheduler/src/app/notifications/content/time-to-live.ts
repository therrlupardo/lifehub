/**
 * Seconds from `time` (`HH:MM`, Polish wall clock, when the rule fires) to
 * the wall-clock `deadline` of the same day (`24:00` = midnight), never less
 * than `minimumSeconds` — a push the push service may drop at once would
 * never reach a phone that is briefly offline. Wall-clock arithmetic: only
 * a rule firing before the night-time DST switch is off by that hour.
 */
export function secondsUntilWallClock(
  time: string,
  deadline: string,
  minimumSeconds: number,
): number {
  return Math.max(
    (minutesOfDay(deadline) - minutesOfDay(time)) * 60,
    minimumSeconds,
  );
}

function minutesOfDay(clock: string): number {
  const [hours, minutes] = clock.split(':').map(Number);
  return hours * 60 + minutes;
}
