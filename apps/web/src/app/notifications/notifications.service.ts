import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import type {
  NotificationRuleRequest,
  NotificationRuleView,
  PushSubscriptionRequest,
  UpdateNotificationRuleRequest,
} from '@lifehub/domain';

/** HTTP client of the notifications API (#20, #118). Wire shapes come from `@lifehub/domain`. */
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

  createRule(
    request: NotificationRuleRequest,
  ): Observable<NotificationRuleView> {
    return this.http.post<NotificationRuleView>(
      '/api/notifications/rules',
      request,
    );
  }

  updateRule(
    id: string,
    request: UpdateNotificationRuleRequest,
  ): Observable<NotificationRuleView> {
    return this.http.patch<NotificationRuleView>(
      `/api/notifications/rules/${id}`,
      request,
    );
  }

  removeRule(id: string): Observable<void> {
    return this.http.delete<void>(`/api/notifications/rules/${id}`);
  }
}
