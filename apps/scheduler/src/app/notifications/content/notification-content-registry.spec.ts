import type { PrismaService } from '@lifehub/database';
import { CustomContentProvider } from './custom-content.provider';
import type { DayPlanReader } from './day-plan-reader';
import { EveningPlanningContentProvider } from './evening-planning-content.provider';
import { MorningReviewContentProvider } from './morning-review-content.provider';
import { NotificationContentRegistry } from './notification-content-registry';
import { RoutineContentProvider } from './routine-content.provider';

describe('NotificationContentRegistry', () => {
  it('serves every known kind and nothing else', () => {
    const routine = new RoutineContentProvider({} as PrismaService);
    const custom = new CustomContentProvider();
    const dayPlans = {} as DayPlanReader;
    const morningReview = new MorningReviewContentProvider(dayPlans);
    const eveningPlanning = new EveningPlanningContentProvider(dayPlans);
    const registry = new NotificationContentRegistry(
      routine,
      custom,
      morningReview,
      eveningPlanning,
    );

    expect(registry.providerFor('routine')).toBe(routine);
    expect(registry.providerFor('custom')).toBe(custom);
    expect(registry.providerFor('morning-review')).toBe(morningReview);
    expect(registry.providerFor('evening-planning')).toBe(eveningPlanning);
    expect(registry.providerFor('finance-monthly')).toBeUndefined();
  });
});
