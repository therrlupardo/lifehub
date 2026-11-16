import type { NotificationTarget } from './custom-reminder';
import type { Rhythm } from './rhythm';

/**
 * Wire contracts of the notifications API (ticket 006 / #20, #118) — shared by
 * the NestJS controllers, the scheduler and the Angular client.
 */

// region notification rules

/**
 * Kinds of Przypomnienie, each with its own content provider in the
 * scheduler. `morning-review` / `evening-planning` (#126) join this list with
 * their providers.
 */
export const NOTIFICATION_KINDS = ['routine', 'custom'] as const;

export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

/** True for a kind the API and the scheduler know. */
export function isNotificationKind(value: unknown): value is NotificationKind {
  return (NOTIFICATION_KINDS as readonly unknown[]).includes(value);
}

/** When a rule fires — common to every kind. */
interface NotificationRuleTiming {
  rhythm: Rhythm;
  /** `HH:MM`, Polish time, on the 15-minute grid. */
  time: string;
  enabled: boolean;
}

/** A reminder to start one training routine. */
export interface RoutineNotificationRuleRequest extends NotificationRuleTiming {
  kind: 'routine';
  routineId: string;
}

/** A Własne Przypomnienie (#120) — static text and the screen a tap opens. */
export interface CustomNotificationRuleRequest extends NotificationRuleTiming {
  kind: 'custom';
  /** Treść — the push title, non-blank (`isValidCustomReminderTitle`). */
  title: string;
  /** Dopisek — the push body; `''` for none. */
  body: string;
  /** "Dotknięcie otwiera" — a key of `NOTIFICATION_TARGETS`, not a URL. */
  target: NotificationTarget;
}

/** Body of `POST /api/notifications/rules` — one shape per kind. */
export type NotificationRuleRequest =
  RoutineNotificationRuleRequest | CustomNotificationRuleRequest;

/**
 * Body of `PATCH /api/notifications/rules/:id` — any subset of the timing
 * fields plus the stored kind's own fields (a routine rule takes `routineId`,
 * a custom one `title` / `body` / `target`). The kind itself never changes.
 */
export type UpdateNotificationRuleRequest = Partial<
  NotificationRuleTiming & {
    routineId: string;
    title: string;
    body: string;
    target: NotificationTarget;
  }
>;

/** A routine rule as listed by the API, with its routine's name. */
export interface RoutineNotificationRuleView extends RoutineNotificationRuleRequest {
  id: string;
  routineName: string;
}

/** A Własne Przypomnienie as listed by the API. */
export interface CustomNotificationRuleView extends CustomNotificationRuleRequest {
  id: string;
}

/** A rule as listed by `GET /api/notifications/rules[?kind=…]`. */
export type NotificationRuleView =
  RoutineNotificationRuleView | CustomNotificationRuleView;

// endregion

// region push subscriptions

/** Body of `POST /api/notifications/subscriptions` — `PushSubscription.toJSON()`. */
export interface PushSubscriptionRequest {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

/** Body of `DELETE /api/notifications/subscriptions`. */
export interface PushUnsubscribeRequest {
  endpoint: string;
}

/** `GET /api/notifications/vapid-public-key` — `null` when push is not configured. */
export interface VapidPublicKeyView {
  publicKey: string | null;
}

// endregion
