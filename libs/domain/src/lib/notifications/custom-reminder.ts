/**
 * Własne Przypomnienie (#120, `kind=custom`): static text the user wrote —
 * Treść (title), an optional Dopisek (body) — and the app screen a tap
 * opens. The rule stores the screen's key, never a free URL, so a tap can
 * only land inside the app.
 */

// region tap targets

/** Screens a Własne Przypomnienie can open ("Dotknięcie otwiera"). */
export const NOTIFICATION_TARGETS = [
  'dashboard',
  'day-plan',
  'training',
  'goals',
] as const;

export type NotificationTarget = (typeof NOTIFICATION_TARGETS)[number];

/** True for a tap target the app knows. */
export function isNotificationTarget(
  value: unknown,
): value is NotificationTarget {
  return (NOTIFICATION_TARGETS as readonly unknown[]).includes(value);
}

/** The app path a tap on a Własne Przypomnienie opens. */
export function notificationTargetPath(target: NotificationTarget): string {
  switch (target) {
    case 'dashboard':
      return '/';
    case 'day-plan':
      return '/day-plan';
    case 'training':
      return '/training/routines';
    case 'goals':
      return '/goals';
  }
}

// endregion

// region text

/** Longest Treść — a push title is cut off on the phone well before that. */
export const CUSTOM_REMINDER_TITLE_MAX_LENGTH = 80;

/** Longest Dopisek. */
export const CUSTOM_REMINDER_BODY_MAX_LENGTH = 200;

/** A Treść is non-blank and at most {@link CUSTOM_REMINDER_TITLE_MAX_LENGTH}
 * characters after trimming. */
export function isValidCustomReminderTitle(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.trim().length > 0 &&
    value.trim().length <= CUSTOM_REMINDER_TITLE_MAX_LENGTH
  );
}

/** A Dopisek may be empty; at most {@link CUSTOM_REMINDER_BODY_MAX_LENGTH}
 * characters after trimming. */
export function isValidCustomReminderBody(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.trim().length <= CUSTOM_REMINDER_BODY_MAX_LENGTH
  );
}

// endregion
