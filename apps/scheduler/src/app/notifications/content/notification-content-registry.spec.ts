import type { PrismaService } from '@lifehub/database';
import { CustomContentProvider } from './custom-content.provider';
import { NotificationContentRegistry } from './notification-content-registry';
import { RoutineContentProvider } from './routine-content.provider';

describe('NotificationContentRegistry', () => {
  it('serves every known kind and nothing else', () => {
    const routine = new RoutineContentProvider({} as PrismaService);
    const custom = new CustomContentProvider();
    const registry = new NotificationContentRegistry(routine, custom);

    expect(registry.providerFor('routine')).toBe(routine);
    expect(registry.providerFor('custom')).toBe(custom);
    expect(registry.providerFor('finance-monthly')).toBeUndefined();
  });
});
