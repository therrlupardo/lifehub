import { Injectable } from '@nestjs/common';
import { CustomContentProvider } from './custom-content.provider';
import { EveningPlanningContentProvider } from './evening-planning-content.provider';
import { MorningReviewContentProvider } from './morning-review-content.provider';
import type { NotificationContentProvider } from './notification-content-provider';
import { RoutineContentProvider } from './routine-content.provider';

/**
 * The content providers by `NotificationRule.kind` (#104). Lives in the
 * scheduler process, reading the same database as the API — no API between
 * the services. Register a new kind's provider here.
 */
@Injectable()
export class NotificationContentRegistry {
  private readonly providers: ReadonlyMap<string, NotificationContentProvider>;

  constructor(
    routine: RoutineContentProvider,
    custom: CustomContentProvider,
    morningReview: MorningReviewContentProvider,
    eveningPlanning: EveningPlanningContentProvider,
  ) {
    this.providers = new Map(
      [routine, custom, morningReview, eveningPlanning].map((provider) => [
        provider.kind,
        provider,
      ]),
    );
  }

  /** The provider of `kind`, or `undefined` for a kind nobody serves. */
  providerFor(kind: string): NotificationContentProvider | undefined {
    return this.providers.get(kind);
  }
}
