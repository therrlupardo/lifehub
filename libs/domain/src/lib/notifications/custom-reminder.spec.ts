import {
  CUSTOM_REMINDER_BODY_MAX_LENGTH,
  CUSTOM_REMINDER_TITLE_MAX_LENGTH,
  isNotificationTarget,
  isValidCustomReminderBody,
  isValidCustomReminderTitle,
  NOTIFICATION_TARGETS,
  notificationTargetPath,
} from './custom-reminder';

describe('notification targets', () => {
  it('maps every target to an app path', () => {
    expect(NOTIFICATION_TARGETS.map(notificationTargetPath)).toEqual([
      '/',
      '/day-plan',
      '/training/routines',
      '/goals',
    ]);
  });

  it('knows only the closed list of targets', () => {
    expect(isNotificationTarget('goals')).toBe(true);
    expect(isNotificationTarget('/goals')).toBe(false);
    expect(isNotificationTarget('finance')).toBe(false);
    expect(isNotificationTarget(undefined)).toBe(false);
  });
});

describe('custom reminder text', () => {
  it('requires a non-blank Treść within the limit', () => {
    expect(isValidCustomReminderTitle('Podlej kwiaty')).toBe(true);
    expect(
      isValidCustomReminderTitle(
        ` ${'a'.repeat(CUSTOM_REMINDER_TITLE_MAX_LENGTH)} `,
      ),
    ).toBe(true);
    expect(isValidCustomReminderTitle('   ')).toBe(false);
    expect(
      isValidCustomReminderTitle(
        'a'.repeat(CUSTOM_REMINDER_TITLE_MAX_LENGTH + 1),
      ),
    ).toBe(false);
    expect(isValidCustomReminderTitle(7)).toBe(false);
  });

  it('accepts an empty Dopisek, rejects a too long one', () => {
    expect(isValidCustomReminderBody('')).toBe(true);
    expect(isValidCustomReminderBody('Wyciąg z banku')).toBe(true);
    expect(
      isValidCustomReminderBody(
        'a'.repeat(CUSTOM_REMINDER_BODY_MAX_LENGTH + 1),
      ),
    ).toBe(false);
    expect(isValidCustomReminderBody(null)).toBe(false);
  });
});
