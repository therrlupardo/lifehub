import {
  formatRoutineSummary,
  reminderTargetPath,
  routineSummary,
  type RoutineItemDose,
} from '@lifehub/domain';

/** The routine fields a reminder notification is built from. */
interface RemindedRoutine {
  id: string;
  name: string;
  items: readonly RoutineItemDose[];
}

/** App icon shown next to the notification (served from `apps/web/public`). */
const NOTIFICATION_ICON = '/icons/icon-192.png';

/**
 * The push payload in the format Angular's service worker (`ngsw-worker.js`)
 * shows on its own: title = routine name, body = its summary line, and a tap
 * focuses an open app window or opens one at the routine's session-start
 * screen — no custom service-worker code (ticket 006 — minimal content).
 */
export function buildReminderNotification(routine: RemindedRoutine) {
  return {
    notification: {
      title: routine.name,
      body: formatRoutineSummary(routineSummary(routine.items)),
      icon: NOTIFICATION_ICON,
      // One visible reminder per routine: a newer one replaces the older.
      tag: `reminder-${routine.id}`,
      data: {
        onActionClick: {
          default: {
            operation: 'navigateLastFocusedOrOpen',
            url: reminderTargetPath(routine.id),
          },
        },
      },
    },
  };
}
