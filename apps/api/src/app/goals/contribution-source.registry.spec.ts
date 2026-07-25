import { ContributionSourceRegistry } from './contribution-source.registry';
import type { ContributionSource } from './contribution-source';

const fakeSource = (key: string): ContributionSource => ({
  key,
  emit: jest.fn().mockResolvedValue([]),
});

describe('ContributionSourceRegistry', () => {
  it('returns a strategy by key', () => {
    const manual = fakeSource('manual');
    const registry = new ContributionSourceRegistry([manual]);

    expect(registry.has('manual')).toBe(true);
    expect(registry.get('manual')).toBe(manual);
  });

  it('has() returns false for an unknown key', () => {
    const registry = new ContributionSourceRegistry([fakeSource('manual')]);
    expect(registry.has('climbing.sessions')).toBe(false);
  });

  it('get() throws for an unknown key', () => {
    const registry = new ContributionSourceRegistry([fakeSource('manual')]);
    expect(() => registry.get('nope')).toThrow(
      'Unknown contribution source: nope',
    );
  });
});
