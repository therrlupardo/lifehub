// Polish labels for the daily home-training streak (#19), shared by the
// streak tile and the training player.

/** "1 dzień", "2 dni", "37 dni" — Polish "day" only changes for exactly one. */
export function dayCountLabel(days: number): string {
  return days === 1 ? '1 dzień' : `${days} dni`;
}
