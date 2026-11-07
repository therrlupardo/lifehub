import { Module } from '@nestjs/common';
import { PushSender } from './push-sender.service';
import { ReminderDispatcher } from './reminder-dispatcher.service';

/** Web Push reminders (ticket 006 / #20): the hourly sending loop. */
@Module({
  providers: [PushSender, ReminderDispatcher],
})
export class RemindersModule {}
