import { buildReminderNotification } from './reminder-notification';

describe('buildReminderNotification', () => {
  it('builds an Angular-SW notification that opens the routine on tap', () => {
    const payload = buildReminderNotification({
      id: 'r1',
      name: 'Poranne rozciąganie',
      items: [
        { sets: 2, durationS: 45, reps: null, restS: 15 },
        { sets: 1, durationS: null, reps: 10, restS: 30 },
      ],
    });

    expect(payload).toEqual({
      notification: {
        title: 'Poranne rozciąganie',
        body: '2 ćwiczenia, 3 serie, ~3 minuty',
        icon: '/icons/icon-192.png',
        tag: 'reminder-r1',
        data: {
          onActionClick: {
            default: {
              operation: 'navigateLastFocusedOrOpen',
              url: '/training/routines/r1',
            },
          },
        },
      },
    });
  });
});
