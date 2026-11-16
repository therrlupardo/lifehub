import { NOTIFICATION_TARGETS, type NotificationTarget } from '@lifehub/domain';

/** Polish names of the screens a Własne Przypomnienie can open (#120). */
export const NOTIFICATION_TARGET_LABELS: Record<NotificationTarget, string> = {
  dashboard: 'Kokpit',
  'day-plan': 'Plan dnia',
  training: 'Trening',
  goals: 'Cele',
};

/** "Dotknięcie otwiera" options, in the order of `NOTIFICATION_TARGETS`. */
export const NOTIFICATION_TARGET_OPTIONS = NOTIFICATION_TARGETS.map(
  (target) => ({ value: target, label: NOTIFICATION_TARGET_LABELS[target] }),
);
