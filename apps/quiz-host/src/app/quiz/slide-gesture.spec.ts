import { PointerTrace, classifySlideGesture } from './slide-gesture';

describe('classifySlideGesture', () => {
  const tap = (x: number, overrides: Partial<PointerTrace> = {}) =>
    classifySlideGesture({
      startX: x,
      startY: 200,
      endX: x,
      endY: 200,
      durationMs: 100,
      viewportWidth: 900,
      ...overrides,
    });

  it('swiping left goes forward, swiping right goes back', () => {
    expect(tap(600, { endX: 400 })).toBe('next');
    expect(tap(400, { endX: 600 })).toBe('previous');
  });

  it('tapping the left third goes back, the rest goes forward', () => {
    expect(tap(100)).toBe('previous');
    expect(tap(450)).toBe('next');
    expect(tap(850)).toBe('next');
  });

  it('a long press opens the overview', () => {
    expect(tap(450, { durationMs: 800 })).toBe('overview');
  });

  it('ignores vertical drags and short wobbly drags', () => {
    expect(tap(450, { endY: 400 })).toBeNull();
    expect(tap(450, { endX: 480 })).toBeNull();
  });
});
