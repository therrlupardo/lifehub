import type { NotificationRule } from '@lifehub/database';
import type { DayPlanReader } from './day-plan-reader';
import { MorningReviewContentProvider } from './morning-review-content.provider';

const MONDAY = '2026-11-16';

const rule = (overrides: Partial<NotificationRule> = {}): NotificationRule => ({
  id: 'rule-1',
  userId: 'u1',
  kind: 'morning-review',
  routineId: null,
  title: null,
  body: null,
  target: null,
  rhythm: { type: 'daily' },
  time: '07:00',
  enabled: true,
  createdAt: new Date(),
  ...overrides,
});

const build = (titles: string[]) => {
  const titlesToDo = jest.fn().mockResolvedValue(titles);
  const provider = new MorningReviewContentProvider({
    titlesToDo,
  } as unknown as DayPlanReader);
  return { provider, titlesToDo };
};

describe('MorningReviewContentProvider', () => {
  it("lists today's Zadania still to do and opens today's plan", async () => {
    const { provider, titlesToDo } = build(['Zakupy', 'Trening', 'Mail']);

    await expect(provider.content(rule(), MONDAY)).resolves.toEqual({
      title: 'Dziś: 3 zadania',
      body: 'Zakupy\nTrening\nMail',
      url: '/day-plan',
    });
    expect(titlesToDo).toHaveBeenCalledWith('u1', MONDAY);
  });

  it('folds the titles after the 7th into "+N więcej"', async () => {
    const titles = Array.from({ length: 9 }, (_, index) => `Z${index + 1}`);
    const { provider } = build(titles);

    const content = await provider.content(rule(), MONDAY);

    expect(content?.title).toBe('Dziś: 9 zadań');
    expect(content?.body.split('\n')).toEqual([
      ...titles.slice(0, 7),
      '+2 więcej',
    ]);
  });

  it('sends nothing without a plan, with an empty one or with everything done', async () => {
    const { provider } = build([]);

    await expect(provider.content(rule(), MONDAY)).resolves.toBeNull();
  });

  it('lives until noon — at least an hour — and replaces the previous one', () => {
    const { provider } = build([]);

    expect(provider.timeToLiveSeconds(rule())).toBe(5 * 60 * 60);
    expect(provider.timeToLiveSeconds(rule({ time: '11:30' }))).toBe(60 * 60);
    expect(provider.timeToLiveSeconds(rule({ time: '13:00' }))).toBe(60 * 60);
    expect(provider.tag()).toBe('morning-review');
  });
});
