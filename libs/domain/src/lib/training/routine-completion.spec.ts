import { routineCompletionDays } from './routine-completion';

describe('routineCompletionDays', () => {
  it('collects the Polish days of complete sessions per routine', () => {
    const days = routineCompletionDays([
      {
        routineId: 'r1',
        // 23:30 UTC on the 16th is already the 17th in Poland.
        startedAt: new Date('2026-11-16T23:30:00Z'),
        itemsDone: ['a', 'b'],
        plannedItemIds: ['a', 'b'],
      },
      {
        routineId: 'r1',
        startedAt: new Date('2026-11-18T08:00:00Z'),
        itemsDone: ['a'],
        plannedItemIds: ['a', 'b'],
      },
      {
        routineId: 'r2',
        startedAt: new Date('2026-11-18T08:00:00Z'),
        itemsDone: ['c'],
        plannedItemIds: ['c'],
      },
    ]);

    expect(days).toEqual(
      new Map([
        ['r1', new Set(['2026-11-17'])],
        ['r2', new Set(['2026-11-18'])],
      ]),
    );
  });
});
