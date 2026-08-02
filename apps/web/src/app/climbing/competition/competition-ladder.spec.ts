import {
  CompetitionConfig,
  entryToLevel,
  ladder,
  levelToEntry,
  maxLevel,
  resultKind,
  summarize,
  topLevel,
} from './competition-ladder';

const zone1NoFlash: CompetitionConfig = {
  zoneCount: 1,
  flashTracked: false,
  positionCount: 10,
};
const zone1Flash: CompetitionConfig = {
  zoneCount: 1,
  flashTracked: true,
  positionCount: 10,
};
const zone2NoFlash: CompetitionConfig = {
  zoneCount: 2,
  flashTracked: false,
  positionCount: 10,
};
const zone2Flash: CompetitionConfig = {
  zoneCount: 2,
  flashTracked: true,
  positionCount: 10,
};

describe('ladder', () => {
  it('builds a single "Zona" rung for zoneCount 1 without flash', () => {
    const rungs = ladder(zone1NoFlash);
    expect(rungs).toEqual([
      { key: 'z1', kind: 'zone', short: 'Zona', name: 'Zona' },
      { key: 'top', kind: 'top', short: 'Top', name: 'Top' },
    ]);
    expect(rungs).toHaveLength(2);
  });

  it('builds a single "Zona" rung plus flash for zoneCount 1 with flash', () => {
    const rungs = ladder(zone1Flash);
    expect(rungs).toEqual([
      { key: 'z1', kind: 'zone', short: 'Zona', name: 'Zona' },
      { key: 'top', kind: 'top', short: 'Top', name: 'Top' },
      { key: 'flash', kind: 'flash', short: 'Flash', name: 'Flash' },
    ]);
    expect(rungs).toHaveLength(3);
  });

  it('builds Z1/Z2 rungs for zoneCount 2 without flash', () => {
    const rungs = ladder(zone2NoFlash);
    expect(rungs).toEqual([
      { key: 'z1', kind: 'zone', short: 'Z1', name: 'Zona 1' },
      { key: 'z2', kind: 'zone', short: 'Z2', name: 'Zona 2' },
      { key: 'top', kind: 'top', short: 'Top', name: 'Top' },
    ]);
    expect(rungs).toHaveLength(3);
  });

  it('builds Z1/Z2/Top/Flash rungs for zoneCount 2 with flash', () => {
    const rungs = ladder(zone2Flash);
    expect(rungs).toEqual([
      { key: 'z1', kind: 'zone', short: 'Z1', name: 'Zona 1' },
      { key: 'z2', kind: 'zone', short: 'Z2', name: 'Zona 2' },
      { key: 'top', kind: 'top', short: 'Top', name: 'Top' },
      { key: 'flash', kind: 'flash', short: 'Flash', name: 'Flash' },
    ]);
    expect(rungs).toHaveLength(4);
  });
});

describe('topLevel / maxLevel', () => {
  it('places Top at level 2 for zoneCount 1', () => {
    expect(topLevel(zone1NoFlash)).toBe(2);
    expect(topLevel(zone1Flash)).toBe(2);
  });

  it('places Top at level 3 for zoneCount 2', () => {
    expect(topLevel(zone2NoFlash)).toBe(3);
    expect(topLevel(zone2Flash)).toBe(3);
  });

  it('maxLevel equals topLevel without flash tracking', () => {
    expect(maxLevel(zone1NoFlash)).toBe(2);
    expect(maxLevel(zone2NoFlash)).toBe(3);
  });

  it('maxLevel is topLevel + 1 with flash tracking', () => {
    expect(maxLevel(zone1Flash)).toBe(3);
    expect(maxLevel(zone2Flash)).toBe(4);
  });
});

describe('levelToEntry', () => {
  it('follows the full ladder for zoneCount 2 with flash', () => {
    expect(levelToEntry(0, 5, zone2Flash)).toEqual({
      position: 5,
      zonesReached: 0,
      top: false,
      flash: false,
    });
    expect(levelToEntry(1, 5, zone2Flash)).toEqual({
      position: 5,
      zonesReached: 1,
      top: false,
      flash: false,
    });
    expect(levelToEntry(2, 5, zone2Flash)).toEqual({
      position: 5,
      zonesReached: 2,
      top: false,
      flash: false,
    });
    expect(levelToEntry(3, 5, zone2Flash)).toEqual({
      position: 5,
      zonesReached: 2,
      top: true,
      flash: false,
    });
    expect(levelToEntry(4, 5, zone2Flash)).toEqual({
      position: 5,
      zonesReached: 2,
      top: true,
      flash: true,
    });
  });

  it('follows the full ladder for zoneCount 1 without flash', () => {
    expect(levelToEntry(0, 7, zone1NoFlash)).toEqual({
      position: 7,
      zonesReached: 0,
      top: false,
      flash: false,
    });
    expect(levelToEntry(1, 7, zone1NoFlash)).toEqual({
      position: 7,
      zonesReached: 1,
      top: false,
      flash: false,
    });
    expect(levelToEntry(2, 7, zone1NoFlash)).toEqual({
      position: 7,
      zonesReached: 1,
      top: true,
      flash: false,
    });
  });

  it('passes position through unchanged', () => {
    expect(levelToEntry(0, 42, zone2Flash).position).toBe(42);
    expect(levelToEntry(4, 42, zone2Flash).position).toBe(42);
  });
});

describe('entryToLevel', () => {
  it('round-trips every level for zoneCount 2 with flash', () => {
    for (let level = 0; level <= maxLevel(zone2Flash); level++) {
      const entry = levelToEntry(level, 1, zone2Flash);
      expect(entryToLevel(entry, zone2Flash)).toBe(level);
    }
  });

  it('round-trips every level for zoneCount 1 without flash', () => {
    for (let level = 0; level <= maxLevel(zone1NoFlash); level++) {
      const entry = levelToEntry(level, 1, zone1NoFlash);
      expect(entryToLevel(entry, zone1NoFlash)).toBe(level);
    }
  });

  it('round-trips every level for zoneCount 1 with flash', () => {
    for (let level = 0; level <= maxLevel(zone1Flash); level++) {
      const entry = levelToEntry(level, 1, zone1Flash);
      expect(entryToLevel(entry, zone1Flash)).toBe(level);
    }
  });

  it('round-trips every level for zoneCount 2 without flash', () => {
    for (let level = 0; level <= maxLevel(zone2NoFlash); level++) {
      const entry = levelToEntry(level, 1, zone2NoFlash);
      expect(entryToLevel(entry, zone2NoFlash)).toBe(level);
    }
  });
});

describe('summarize', () => {
  it('counts top/zones/flash across all routes for zoneCount 2 with flash', () => {
    expect(summarize([0, 1, 2, 3, 4], zone2Flash)).toEqual({
      top: 2,
      zones: 7,
      flash: 1,
    });
  });

  it('always reports flash 0 when flashTracked is false', () => {
    expect(summarize([0, 1, 2, 3], zone2NoFlash)).toEqual({
      top: 1,
      zones: 5,
      flash: 0,
    });
  });
});

describe('resultKind', () => {
  it('returns empty string for level 0 (nic)', () => {
    expect(resultKind(0, zone2Flash)).toBe('');
  });

  it('returns "zone" for zone rungs', () => {
    expect(resultKind(1, zone2Flash)).toBe('zone');
    expect(resultKind(2, zone2Flash)).toBe('zone');
    expect(resultKind(1, zone1NoFlash)).toBe('zone');
  });

  it('returns "top" for the Top rung', () => {
    expect(resultKind(3, zone2Flash)).toBe('top');
    expect(resultKind(2, zone1NoFlash)).toBe('top');
  });

  it('returns "flash" for the Flash rung', () => {
    expect(resultKind(4, zone2Flash)).toBe('flash');
    expect(resultKind(3, zone1Flash)).toBe('flash');
  });
});
