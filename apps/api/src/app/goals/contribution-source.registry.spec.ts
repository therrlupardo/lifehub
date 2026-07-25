import { ContributionSourceRegistry } from './contribution-source.registry';
import type { ContributionSource } from './contribution-source';

const fakeSource = (key: string): ContributionSource => ({
  key,
  emit: jest.fn().mockResolvedValue([]),
});

describe('ContributionSourceRegistry', () => {
  it('zwraca strategię po kluczu', () => {
    const manual = fakeSource('manual');
    const registry = new ContributionSourceRegistry([manual]);

    expect(registry.has('manual')).toBe(true);
    expect(registry.get('manual')).toBe(manual);
  });

  it('has() zwraca false dla nieznanego klucza', () => {
    const registry = new ContributionSourceRegistry([fakeSource('manual')]);
    expect(registry.has('climbing.sessions')).toBe(false);
  });

  it('get() rzuca dla nieznanego klucza', () => {
    const registry = new ContributionSourceRegistry([fakeSource('manual')]);
    expect(() => registry.get('nope')).toThrow('Nieznane źródło wkładów: nope');
  });
});
