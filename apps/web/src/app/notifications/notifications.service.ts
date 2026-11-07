import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import type {
  PushSubscriptionRequest,
  ReminderRuleRequest,
  ReminderRuleView,
  UpdateReminderRuleRequest,
} from '@lifehub/domain';

/** HTTP client of the notifications API (#20). Wire shapes come from `@lifehub/domain`. */
@Injectable({ providedIn: 'root' })
export class NotificationsService {
  private readonly http = inject(HttpClient);

  /** Stores (or refreshes) this device's push subscription server-side. */
  subscribe(request: PushSubscriptionRequest): Observable<void> {
    return this.http.post<void>('/api/notifications/subscriptions', request);
  }

  /** Forgets this device's push subscription server-side. */
  unsubscribe(endpoint: string): Observable<void> {
    return this.http.delete<void>('/api/notifications/subscriptions', {
      body: { endpoint },
    });
  }

  createReminder(request: ReminderRuleRequest): Observable<ReminderRuleView> {
    return this.http.post<ReminderRuleView>(
      '/api/notifications/reminders',
      request,
    );
  }

  updateReminder(
    id: string,
    request: UpdateReminderRuleRequest,
  ): Observable<ReminderRuleView> {
    return this.http.patch<ReminderRuleView>(
      `/api/notifications/reminders/${id}`,
      request,
    );
  }

  removeReminder(id: string): Observable<void> {
    return this.http.delete<void>(`/api/notifications/reminders/${id}`);
  }
}
