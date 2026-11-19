import {
  isTaskRefDone,
  isTaskRefKind,
  storedTaskRef,
  taskRefKey,
} from './task-ref';

describe('Odwołanie', () => {
  it('knows only routines in the MVP', () => {
    expect(isTaskRefKind('routine')).toBe(true);
    expect(isTaskRefKind('finance')).toBe(false);
    expect(isTaskRefKind(undefined)).toBe(false);
  });

  it('is done when its key is among the refs done that day', () => {
    const ref = { kind: 'routine', id: 'r1' } as const;
    const done = new Set([taskRefKey(ref)]);

    expect(isTaskRefDone(ref, done)).toBe(true);
    expect(isTaskRefDone({ kind: 'routine', id: 'r2' }, done)).toBe(false);
    expect(isTaskRefDone(null, done)).toBe(false);
  });
});

describe('storedTaskRef', () => {
  it('reads both columns, or nothing', () => {
    expect(storedTaskRef({ refKind: 'routine', refId: 'r1' })).toEqual({
      kind: 'routine',
      id: 'r1',
    });
    expect(storedTaskRef({ refKind: null, refId: null })).toBeNull();
    expect(storedTaskRef({ refKind: 'finance', refId: 'f1' })).toBeNull();
  });
});
