/**
 * Competition mode domain logic.
 *
 * The UI holds one "level" per climbing route: 0 = nothing climbed, higher levels move up
 * a dependent ladder `nic < zona [< zona 2] < top [< flash]`. This module is the single
 * source of truth for converting a level to/from the API entry shape and for deriving the
 * live counters shown while a competition session is in progress.
 *
 * Framework-free by design: no Angular imports, so it is trivially unit-testable and can be
 * reused by both the session service and any presentational components.
 */

/** Competition format: generates the ladder and the route list. Mirrors CompConfigDto. */
export interface CompetitionConfig {
  zoneCount: 1 | 2;
  flashTracked: boolean;
  positionCount: number;
}

/** One competition route result, ready for the API. Mirrors CompetitionEntryDto. */
export interface CompetitionEntryInput {
  position: number;
  zonesReached: number;
  top: boolean;
  flash: boolean;
}

/** One rung of the result ladder (excludes "nic"). */
export interface LadderRung {
  key: 'z1' | 'z2' | 'top' | 'flash';
  kind: 'zone' | 'top' | 'flash'; // drives the result colour
  short: string; // 'Z1' | 'Z2' | 'Zona' | 'Top' | 'Flash'
  name: string; // 'Zona 1' | 'Zona' | 'Zona 2' | 'Top' | 'Flash'
}

/** The ordered rungs for a config. zoneCount 1 => single "Zona" (short "Zona"). */
export function ladder(config: CompetitionConfig): LadderRung[] {
  const rungs: LadderRung[] =
    config.zoneCount === 1
      ? [{ key: 'z1', kind: 'zone', short: 'Zona', name: 'Zona' }]
      : [
          { key: 'z1', kind: 'zone', short: 'Z1', name: 'Zona 1' },
          { key: 'z2', kind: 'zone', short: 'Z2', name: 'Zona 2' },
        ];

  rungs.push({ key: 'top', kind: 'top', short: 'Top', name: 'Top' });

  if (config.flashTracked) {
    rungs.push({ key: 'flash', kind: 'flash', short: 'Flash', name: 'Flash' });
  }

  return rungs;
}

/** 1-based level index of the Top rung. */
export function topLevel(config: CompetitionConfig): number {
  return config.zoneCount + 1;
}

/** Highest reachable level = ladder(config).length. */
export function maxLevel(config: CompetitionConfig): number {
  return ladder(config).length;
}

/** Derive the API entry from a route's level (0 = nic). */
export function levelToEntry(
  level: number,
  position: number,
  config: CompetitionConfig,
): CompetitionEntryInput {
  const top = level >= topLevel(config);
  const flash = config.flashTracked && level >= topLevel(config) + 1;
  const zonesReached = Math.min(level, config.zoneCount);

  return { position, zonesReached, top, flash };
}

/** Inverse of levelToEntry (hydration / round-trip). */
export function entryToLevel(
  entry: CompetitionEntryInput,
  config: CompetitionConfig,
): number {
  if (entry.flash) {
    return topLevel(config) + 1;
  }
  if (entry.top) {
    return topLevel(config);
  }
  return entry.zonesReached;
}

/** Result colour bucket for a level: '' (nic) | 'zone' | 'top' | 'flash'. */
export function resultKind(
  level: number,
  config: CompetitionConfig,
): '' | 'zone' | 'top' | 'flash' {
  if (level <= 0) {
    return '';
  }
  const rungs = ladder(config);
  const rung = rungs[level - 1];
  return rung ? rung.kind : '';
}

/** Live counters over all routes. */
export function summarize(
  levels: number[],
  config: CompetitionConfig,
): { top: number; zones: number; flash: number } {
  let top = 0;
  let zones = 0;
  let flash = 0;

  for (const level of levels) {
    const entry = levelToEntry(level, 0, config);
    if (entry.top) {
      top++;
    }
    if (entry.flash) {
      flash++;
    }
    zones += entry.zonesReached;
  }

  return { top, zones, flash };
}
