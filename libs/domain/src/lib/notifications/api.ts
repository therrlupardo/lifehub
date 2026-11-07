/**
 * Wire contracts of the notifications API (ticket 006 / #20) — shared by the
 * NestJS controllers and the Angular client.
 */

/** Body of `POST /api/notifications/reminders`. */
export interface ReminderRuleRequest {
  routineId: string;
  /** ISO weekday mask — bit 0 = Monday … bit 6 = Sunday. */
  daysOfWeek: number;
  /** Full local hour, 0–23, Polish time. */
  hour: number;
  enabled: boolean;
}

/** Body of `PATCH /api/notifications/reminders/:id` — any subset of fields. */
export type UpdateReminderRuleRequest = Partial<ReminderRuleRequest>;

/** A reminder rule as listed by the API, with its routine's name. */
export interface ReminderRuleView extends ReminderRuleRequest {
  id: string;
  routineName: string;
}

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
