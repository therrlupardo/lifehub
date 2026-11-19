import { Route, UrlSegment } from '@angular/router';
import { isCalendarDay } from '@lifehub/domain';
import { authGuard } from './auth/auth.guard';
import { ErrorPage, ErrorPageData } from './errors/error-page/error-page';
import { Home } from './home/home';
import { Shell } from './layout/shell/shell';
import { Login } from './login/login';

export const appRoutes: Route[] = [
  { path: 'login', component: Login },
  {
    // Authenticated area — the Kokpit shell wraps every child page.
    path: '',
    component: Shell,
    canActivate: [authGuard],
    children: [
      { path: '', component: Home },
      {
        // Lazy so the stepper's PrimeNG inputs stay out of the initial bundle.
        path: 'climbing/new',
        loadComponent: () =>
          import('./climbing/session-entry/session-entry').then(
            (m) => m.SessionEntry,
          ),
      },
      {
        // Edit a saved session (#94) — same stepper, prefilled.
        path: 'climbing/sessions/:id/edit',
        loadComponent: () =>
          import('./climbing/session-entry/session-entry').then(
            (m) => m.SessionEntry,
          ),
      },
      {
        // Session history feed with infinite scroll (#44).
        path: 'climbing/history',
        loadComponent: () =>
          import('./climbing/history/history').then((m) => m.History),
      },
      {
        // Grade progression charts (#51); lazy so chart.js stays out of the
        // history bundle.
        path: 'climbing/stats',
        loadComponent: () =>
          import('./climbing/stats/stats').then((m) => m.ClimbingStats),
      },
      {
        // Annual goals management: list with a year switch (#46).
        path: 'goals',
        loadComponent: () =>
          import('./goals/goal-list/goal-list').then((m) => m.GoalList),
      },
      {
        // Create a goal (#46).
        path: 'goals/new',
        loadComponent: () =>
          import('./goals/goal-form/goal-form').then((m) => m.GoalForm),
      },
      {
        // Goal details: progress, contribution history, manual entries (#48).
        path: 'goals/:id',
        loadComponent: () =>
          import('./goals/goal-details/goal-details').then(
            (m) => m.GoalDetails,
          ),
      },
      {
        // Edit a goal (#46) — same form, prefilled.
        path: 'goals/:id/edit',
        loadComponent: () =>
          import('./goals/goal-form/goal-form').then((m) => m.GoalForm),
      },
      {
        // "Powiadomienia" (#120), opened by the cog in the Kokpit header: this
        // device's push state and the Własne Przypomnienia.
        path: 'notifications',
        loadComponent: () =>
          import('./notifications/notification-settings/notification-settings').then(
            (m) => m.NotificationSettings,
          ),
      },
      {
        // Add / edit a Własne Przypomnienie (#120) — the shared form, kind=custom.
        path: 'notifications/new',
        loadComponent: () =>
          import('./notifications/custom-reminder-editor/custom-reminder-editor').then(
            (m) => m.CustomReminderEditor,
          ),
      },
      {
        path: 'notifications/:id/edit',
        loadComponent: () =>
          import('./notifications/custom-reminder-editor/custom-reminder-editor').then(
            (m) => m.CustomReminderEditor,
          ),
      },
      {
        // Home-training module (Etap 2, ticket 003/012): routine list.
        path: 'training/routines',
        loadComponent: () =>
          import('./training/routine-list/routine-list').then(
            (m) => m.RoutineList,
          ),
      },
      {
        // Routine reminders (#20, #118): routine NotificationRule CRUD; the device's push
        // state is a summary linking to /notifications (#120). Declared
        // before `training/routines/:id` only for readability — paths differ.
        path: 'training/reminders',
        loadComponent: () =>
          import('./notifications/reminder-settings/reminder-settings').then(
            (m) => m.ReminderSettings,
          ),
      },
      {
        // Add / edit a routine reminder (#119) — the shared Przypomnienie form, kind=routine.
        path: 'training/reminders/new',
        loadComponent: () =>
          import('./notifications/routine-reminder-editor/routine-reminder-editor').then(
            (m) => m.RoutineReminderEditor,
          ),
      },
      {
        path: 'training/reminders/:id/edit',
        loadComponent: () =>
          import('./notifications/routine-reminder-editor/routine-reminder-editor').then(
            (m) => m.RoutineReminderEditor,
          ),
      },
      {
        // Create a routine — declared before `training/routines/:id` so
        // "new" is never read as an id.
        path: 'training/routines/new',
        loadComponent: () =>
          import('./training/routine-editor/routine-editor').then(
            (m) => m.RoutineEditor,
          ),
      },
      {
        // Edit a routine — same editor, prefilled.
        path: 'training/routines/:id/edit',
        loadComponent: () =>
          import('./training/routine-editor/routine-editor').then(
            (m) => m.RoutineEditor,
          ),
      },
      {
        // Session start for one routine; swaps in the player in place once
        // the session is created (no `GET /sessions/:id` in the contract).
        // Also the tap target of a reminder push (`reminderTargetPath`, #20).
        path: 'training/routines/:id',
        loadComponent: () =>
          import('./training/session-start/session-start').then(
            (m) => m.SessionStart,
          ),
      },
      {
        // Plan dnia (#122): today's plan with the day axis. Reached from the
        // Kokpit tile — no tab of its own (decision #106).
        path: 'day-plan',
        loadComponent: () =>
          import('./day-plan/day-plan-screen/day-plan-screen').then(
            (m) => m.DayPlanScreen,
          ),
      },
      {
        // Wieczorne planowanie (#123): the 3-step wizard that makes tomorrow
        // Ułożony. Linked from the Kokpit banner; the tap target of the
        // evening planning push (#126).
        path: 'day-plan/evening',
        loadComponent: () =>
          import('./day-plan/evening-planning/evening-planning').then(
            (m) => m.EveningPlanning,
          ),
      },
      {
        // Zadania cykliczne (#124), linked from the day plan settings.
        path: 'day-plan/recurring',
        loadComponent: () =>
          import('./day-plan/recurring-tasks/recurring-tasks').then(
            (m) => m.RecurringTasks,
          ),
      },
      {
        // Add / edit a Zadanie cykliczne (#124).
        path: 'day-plan/recurring/new',
        loadComponent: () =>
          import('./day-plan/recurring-task-editor/recurring-task-editor').then(
            (m) => m.RecurringTaskEditor,
          ),
      },
      {
        path: 'day-plan/recurring/:id/edit',
        loadComponent: () =>
          import('./day-plan/recurring-task-editor/recurring-task-editor').then(
            (m) => m.RecurringTaskEditor,
          ),
      },
      {
        // Add / edit a Poranny przegląd or Wieczorne planowanie Przypomnienie
        // (#126) — the shared Przypomnienie form; listed in the day plan settings.
        path: 'day-plan/reminders/new',
        loadComponent: () =>
          import('./notifications/day-plan-reminder-editor/day-plan-reminder-editor').then(
            (m) => m.DayPlanReminderEditor,
          ),
      },
      {
        path: 'day-plan/reminders/:id/edit',
        loadComponent: () =>
          import('./notifications/day-plan-reminder-editor/day-plan-reminder-editor').then(
            (m) => m.DayPlanReminderEditor,
          ),
      },
      {
        // The Plan dnia of one day, picked on the axis. Declared after the
        // fixed `day-plan/*` paths; anything but a calendar day is not found.
        path: 'day-plan/:date',
        canMatch: [
          (_route: Route, segments: UrlSegment[]) =>
            isCalendarDay(segments[1]?.path ?? ''),
        ],
        loadComponent: () =>
          import('./day-plan/day-plan-screen/day-plan-screen').then(
            (m) => m.DayPlanScreen,
          ),
      },
      {
        // Shown by the error interceptor on a 403 (#93).
        path: 'access-denied',
        component: ErrorPage,
        data: {
          icon: 'pi pi-lock',
          title: 'Brak dostępu',
          message: 'Nie masz dostępu do tej strony.',
        } satisfies ErrorPageData,
      },
      {
        // Unknown URL, or a 404 for the resource a route is about (#93).
        path: '**',
        component: ErrorPage,
        data: {
          icon: 'pi pi-compass',
          title: 'Nie znaleziono',
          message: 'Ta strona nie istnieje albo została usunięta.',
        } satisfies ErrorPageData,
      },
    ],
  },
];
