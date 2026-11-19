import { buildNotificationPayload } from './notification-payload';

describe('buildNotificationPayload', () => {
  it('builds an Angular-SW notification that opens the url on tap', () => {
    const payload = buildNotificationPayload(
      {
        title: 'Poranne rozciąganie',
        body: '2 ćwiczenia, 3 serie, ~3 minuty',
        url: '/training/routines/r1',
      },
      'routine:r1',
    );

    expect(payload).toEqual({
      notification: {
        title: 'Poranne rozciąganie',
        body: '2 ćwiczenia, 3 serie, ~3 minuty',
        icon: '/icons/icon-192.png',
        tag: 'routine:r1',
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
