import { Module } from '@nestjs/common';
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
    NotificationContentRegistry,
    NotificationDispatcher,
  ],
})
export class NotificationsModule {}
