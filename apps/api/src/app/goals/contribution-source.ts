import type { Contribution } from '@lifehub/domain';

/** Context passed to a strategy when computing a single goal. */
export interface ContributionContext {
  userId: string;
  year: number;
  goalId: string;
  params: Record<string, unknown>;
}

/**
 * Contribution source strategy. Code, not data — reads the module's table
 * directly (the stream is an interface, not a table). `qualifyingDays` is only
 * required for goals with a CALENDAR target: the number of calendar days the
 * goal's `targetFactor` multiplies — for attendance (`training.qualifiedDays`)
 * the days elapsed in the goal year, so 0.95 reads "95% of the days so far"
 * (ticket 003).
 */
export interface ContributionSource {
  readonly key: string;
  emit(ctx: ContributionContext): Promise<Contribution[]>;
  qualifyingDays?(ctx: ContributionContext): Promise<number>;
}

/** DI token: injects the array of all registered strategies. */
export const CONTRIBUTION_SOURCES = Symbol('CONTRIBUTION_SOURCES');
