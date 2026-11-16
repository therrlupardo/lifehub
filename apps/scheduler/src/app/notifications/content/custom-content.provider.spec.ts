import { Logger } from '@nestjs/common';
import type { NotificationRule } from '@lifehub/database';
import { CustomContentProvider } from './custom-content.provider';

const rule = (overrides: Partial<NotificationRule> = {}): NotificationRule => ({
  id: 'rule-1',
  userId: 'u1',
  kind: 'custom',
  routineId: null,
  title: 'Podlej kwiaty',
  body: 'Te na parapecie',
  target: 'day-plan',
  rhythm: { type: 'weekdays', weekdays: [5] },
  time: '10:00',
  enabled: true,
  createdAt: new Date(),
  ...overrides,
});

describe('CustomContentProvider', () => {
  const provider = new CustomContentProvider();

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it("shows the rule's own text and opens its target screen", async () => {
    await expect(provider.content(rule())).resolves.toEqual({
      title: 'Podlej kwiaty',
      body: 'Te na parapecie',
      url: '/day-plan',
    });
    await expect(
      provider.content(rule({ body: null, target: 'dashboard' })),
    ).resolves.toEqual({ title: 'Podlej kwiaty', body: '', url: '/' });
  });

  it('tags by rule and lives 6 hours', () => {
    expect(provider.kind).toBe('custom');
    expect(provider.tag(rule())).toBe('custom:rule-1');
    expect(provider.timeToLiveSeconds()).toBe(6 * 60 * 60);
  });

  it('sends nothing, with a warning, for a rule without a title or a known target', async () => {
    await expect(provider.content(rule({ title: null }))).resolves.toBeNull();
    await expect(
      provider.content(rule({ target: 'https://example.com' })),
    ).resolves.toBeNull();
    expect(Logger.prototype.warn).toHaveBeenCalledTimes(2);
  });
});
