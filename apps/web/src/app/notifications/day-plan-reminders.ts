import {
  isDayPlanNotificationKind,
  type DayPlanNotificationKind,
  type DayPlanNotificationRuleView,
  type NotificationRuleView,
} from '@lifehub/domain';

/** What the Plan dnia Przypomnienia (#126) are called in the app. */
export const DAY_PLAN_REMINDER_LABELS: Record<DayPlanNotificationKind, string> =
  {
    'morning-review': 'Poranny przegląd',
    'evening-planning': 'Wieczorne planowanie',
  };

/** True for a Poranny przegląd or Wieczorne planowanie rule. */
export function isDayPlanRule(
  rule: NotificationRuleView,
): rule is DayPlanNotificationRuleView {
  return isDayPlanNotificationKind(rule.kind);
}
