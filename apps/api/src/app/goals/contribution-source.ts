import type { Contribution } from '@lifehub/domain';

/** Kontekst przekazywany strategii przy liczeniu jednego celu. */
export interface ContributionContext {
  userId: string;
  year: number;
  goalId: string;
  params: Record<string, unknown>;
}

/**
 * Strategia źródła wkładów. Kod, nie dane — czyta tabelę modułu wprost
 * (strumień jest interfejsem, nie tabelą). `qualifyingDays` wymagane tylko
 * dla celów z targetem CALENDAR (np. formuła streaka).
 */
export interface ContributionSource {
  readonly key: string;
  emit(ctx: ContributionContext): Promise<Contribution[]>;
  qualifyingDays?(ctx: ContributionContext): Promise<number>;
}

/** Token DI: wstrzykuje tablicę wszystkich zarejestrowanych strategii. */
export const CONTRIBUTION_SOURCES = Symbol('CONTRIBUTION_SOURCES');
