import type { NotificationContent } from './content/notification-content-provider';

/** App icon shown next to the notification (served from `apps/web/public`). */
const NOTIFICATION_ICON = '/icons/icon-192.png';

/**
 * The push payload in the format Angular's service worker (`ngsw-worker.js`)
 * shows on its own: a tap focuses an open app window or opens one at `url` —
 * no custom service-worker code, no actions (#104). A newer notification
 * with the same `tag` replaces the older one.
 */
export function buildNotificationPayload(
  content: NotificationContent,
  tag: string,
) {
  return {
    notification: {
      title: content.title,
      body: content.body,
      icon: NOTIFICATION_ICON,
      tag,
      data: {
        onActionClick: {
          default: {
            operation: 'navigateLastFocusedOrOpen',
            url: content.url,
          },
        },
      },
    },
  };
}
