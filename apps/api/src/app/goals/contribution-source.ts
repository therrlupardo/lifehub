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
 * directly (the stream is an interface, not a table). `calendarDays` is only
 * required for goals with a CALENDAR target: the number of calendar days the
 * goal's `targetFactor` multiplies (rounded up, `calendarTarget`) — for
 * attendance (`training.qualifiedDays`) every day of the goal year, so 0.95
 * reads "347 of the 365 days" (ticket 003).
 */
export interface ContributionSource {
  readonly key: string;
  emit(ctx: ContributionContext): Promise<Contribution[]>;
  calendarDays?(ctx: ContributionContext): Promise<number>;
}

/** DI token: injects the array of all registered strategies. */
export const CONTRIBUTION_SOURCES = Symbol('CONTRIBUTION_SOURCES');
