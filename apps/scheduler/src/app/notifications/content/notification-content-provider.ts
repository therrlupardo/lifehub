import type { NotificationRule } from '@lifehub/database';

/** What a push shows: tapping it opens `url` inside the app. */
export interface NotificationContent {
  title: string;
  body: string;
  url: string;
}

/**
 * The content source of one notification kind (#104). The dispatcher asks it
 * for every due rule of its kind; `null` suppresses the push (e.g. Poranny
 * przegląd with an empty Plan dnia). One file per kind — a new module adds a
 * kind and its provider, registered in `NotificationContentRegistry`.
 */
export interface NotificationContentProvider {
  /** The `NotificationRule.kind` this provider serves. */
  readonly kind: string;

  /** How long the push service may hold the message before dropping it. */
  timeToLiveSeconds(rule: NotificationRule, day: string): number;

  /** Notifications with the same tag replace each other on the device. */
  tag(rule: NotificationRule): string;

  /** The content for `rule` firing on Polish calendar day `day`, or `null`
   * when there is nothing worth a push. */
  content(
    rule: NotificationRule,
    day: string,
  ): Promise<NotificationContent | null>;
}
