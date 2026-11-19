import type { NotificationRule } from '@lifehub/database';
import type { DayPlanReader } from './day-plan-reader';
import { EveningPlanningContentProvider } from './evening-planning-content.provider';

const MONDAY = '2026-11-16';
const TUESDAY = '2026-11-17';

const rule = (overrides: Partial<NotificationRule> = {}): NotificationRule => ({
  id: 'rule-1',
  userId: 'u1',
  kind: 'evening-planning',
  routineId: null,
  title: null,
  body: null,
  target: null,
  rhythm: { type: 'daily' },
  time: '21:00',
  enabled: true,
  createdAt: new Date(),
  ...overrides,
});

const build = (tomorrowPlanned: boolean, catchUpCount: number) => {
  const dayPlans = {
    isPlanned: jest.fn().mockResolvedValue(tomorrowPlanned),
    catchUpCount: jest.fn().mockResolvedValue(catchUpCount),
  };
  const provider = new EveningPlanningContentProvider(
    dayPlans as unknown as DayPlanReader,
  );
  return { provider, dayPlans };
};

describe('EveningPlanningContentProvider', () => {
  it('asks to plan tomorrow and opens the wizard', async () => {
    const { provider, dayPlans } = build(false, 0);

    await expect(provider.content(rule(), MONDAY)).resolves.toEqual({
      title: 'Ułóż plan na jutro',
      body: '',
      url: '/day-plan/evening',
    });
    expect(dayPlans.isPlanned).toHaveBeenCalledWith('u1', TUESDAY);
    expect(dayPlans.catchUpCount).toHaveBeenCalledWith('u1', TUESDAY, MONDAY);
  });

  it('tells how many Zadania are waiting to be caught up', async () => {
    const { provider } = build(false, 2);

    await expect(provider.content(rule(), MONDAY)).resolves.toMatchObject({
      body: '2 zadania do nadrobienia',
    });
  });

  it('sends nothing when tomorrow is already Ułożony', async () => {
    const { provider, dayPlans } = build(true, 3);

    await expect(provider.content(rule(), MONDAY)).resolves.toBeNull();
    expect(dayPlans.catchUpCount).not.toHaveBeenCalled();
  });

  it('lives until midnight — at least one slot — and replaces the previous one', () => {
    const { provider } = build(false, 0);

    expect(provider.timeToLiveSeconds(rule())).toBe(3 * 60 * 60);
    expect(provider.timeToLiveSeconds(rule({ time: '23:45' }))).toBe(15 * 60);
    expect(provider.tag()).toBe('evening-planning');
  });
});
