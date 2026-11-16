import { Module } from '@nestjs/common';
import { CustomContentProvider } from './content/custom-content.provider';
import { DayPlanReader } from './content/day-plan-reader';
import { EveningPlanningContentProvider } from './content/evening-planning-content.provider';
import { MorningReviewContentProvider } from './content/morning-review-content.provider';
import { NotificationContentRegistry } from './content/notification-content-registry';
import { RoutineContentProvider } from './content/routine-content.provider';
import { NotificationDispatcher } from './notification-dispatcher.service';
import { PushSender } from './push-sender.service';

/** Web Push Przypomnienia (#20, #118): the quarter-hourly sending loop and
 * the content providers per notification kind. */
@Module({
  providers: [
    PushSender,
    RoutineContentProvider,
    CustomContentProvider,
    DayPlanReader,
    MorningReviewContentProvider,
    EveningPlanningContentProvider,
    NotificationContentRegistry,
    NotificationDispatcher,
  ],
})
export class NotificationsModule {}
