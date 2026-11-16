import type { NotificationTarget } from './custom-reminder';
import type { Rhythm } from './rhythm';

/**
 * Wire contracts of the notifications API (ticket 006 / #20, #118) — shared by
 * the NestJS controllers, the scheduler and the Angular client.
 */

// region notification rules

/**
 * Kinds of Przypomnienie, each with its own content provider in the
 * scheduler: a routine reminder, a Własne Przypomnienie (#120) and the two
 * Plan dnia moments (#126) — Poranny przegląd and Wieczorne planowanie.
 */
export const NOTIFICATION_KINDS = [
  'routine',
  'custom',
  'morning-review',
  'evening-planning',
] as const;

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

/** The Plan dnia kinds (#126) — edited on the Plan dnia screen. */
export const DAY_PLAN_NOTIFICATION_KINDS = [
  'morning-review',
  'evening-planning',
] as const;

export type DayPlanNotificationKind =
  (typeof DAY_PLAN_NOTIFICATION_KINDS)[number];

/** True for Poranny przegląd or Wieczorne planowanie. */
export function isDayPlanNotificationKind(
  value: unknown,
): value is DayPlanNotificationKind {
  return (DAY_PLAN_NOTIFICATION_KINDS as readonly unknown[]).includes(value);
}

/**
 * Poranny przegląd or Wieczorne planowanie (#126) — only the timing: the
 * text is built from the Plan dnia when the push goes out.
 */
export interface DayPlanNotificationRuleRequest extends NotificationRuleTiming {
  kind: DayPlanNotificationKind;
}

/** Body of `POST /api/notifications/rules` — one shape per kind. */
export type NotificationRuleRequest =
  | RoutineNotificationRuleRequest
  | CustomNotificationRuleRequest
  | DayPlanNotificationRuleRequest;

/**
 * Body of `PATCH /api/notifications/rules/:id` — any subset of the timing
 * fields plus the stored kind's own fields (a routine rule takes `routineId`,
 * a custom one `title` / `body` / `target`, the Plan dnia kinds only timing).
 * The kind itself never changes.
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

/** A Poranny przegląd / Wieczorne planowanie rule as listed by the API. */
export interface DayPlanNotificationRuleView extends DayPlanNotificationRuleRequest {
  id: string;
}

/** A rule as listed by `GET /api/notifications/rules[?kind=…]`. */
export type NotificationRuleView =
  | RoutineNotificationRuleView
  | CustomNotificationRuleView
  | DayPlanNotificationRuleView;

// endregion

// region default rules

/**
 * Modules that give a user default rules once (#126): `POST
 * /api/notifications/defaults/:module` creates them the first time and never
 * again — not even after the user deleted them.
 */
export const NOTIFICATION_DEFAULTS_MODULES = ['day-plan'] as const;

export type NotificationDefaultsModule =
  (typeof NOTIFICATION_DEFAULTS_MODULES)[number];

/** True for a module that has default rules. */
export function isNotificationDefaultsModule(
  value: unknown,
): value is NotificationDefaultsModule {
  return (NOTIFICATION_DEFAULTS_MODULES as readonly unknown[]).includes(value);
}

/**
 * The default rules of each module. Plan dnia: Poranny przegląd at 7:00 and
 * Wieczorne planowanie at 21:00, every day (decision #105).
 */
export const NOTIFICATION_DEFAULT_RULES: Record<
  NotificationDefaultsModule,
  readonly NotificationRuleRequest[]
> = {
  'day-plan': [
    {
      kind: 'morning-review',
      rhythm: { type: 'daily' },
      time: '07:00',
      enabled: true,
    },
    {
      kind: 'evening-planning',
      rhythm: { type: 'daily' },
      time: '21:00',
      enabled: true,
    },
  ],
};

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
