import {
  isPlannedSessionComplete,
  isSessionComplete,
  type Routine,
} from './types';

const routine = (itemIds: string[]): Pick<Routine, 'items'> => ({
  items: itemIds.map((id) => ({
    id,
    exerciseId: `ex-${id}`,
    order: 0,
    sets: 1,
    durationS: 30,
    reps: null,
    restS: 10,
    loadKg: null,
  })),
});

describe('isSessionComplete', () => {
  it('is complete when every item is checked off', () => {
    expect(
      isSessionComplete({ itemsDone: ['a', 'b'] }, routine(['a', 'b'])),
    ).toBe(true);
  });

  it('is incomplete when an item is missing', () => {
    expect(isSessionComplete({ itemsDone: ['a'] }, routine(['a', 'b']))).toBe(
      false,
    );
  });

  it('ignores checked ids that are not in the routine', () => {
    expect(
      isSessionComplete(
        { itemsDone: ['a', 'b', 'ghost'] },
        routine(['a', 'b']),
      ),
    ).toBe(true);
  });

  it('an empty routine is never complete', () => {
    expect(isSessionComplete({ itemsDone: [] }, routine([]))).toBe(false);
  });
});

describe('isPlannedSessionComplete', () => {
  it('judges a stored session against the item ids planned at its start', () => {
    expect(
      isPlannedSessionComplete({
        itemsDone: ['a', 'b'],
        plannedItemIds: ['a'],
      }),
    ).toBe(true);
    expect(
      isPlannedSessionComplete({
        itemsDone: ['a'],
        plannedItemIds: ['a', 'b'],
      }),
    ).toBe(false);
    expect(
      isPlannedSessionComplete({ itemsDone: [], plannedItemIds: [] }),
    ).toBe(false);
  });
});
