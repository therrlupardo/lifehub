/** Najkrótszy poziomy ruch palca (px), który liczy się jako przewinięcie. */
const SWIPE_MIN_DISTANCE = 50;
/** Największy ruch (px), przy którym dotknięcie to jeszcze stuknięcie, a nie przeciągnięcie. */
const TAP_MAX_DISTANCE = 12;
/** Od tak długiego przytrzymania (ms) stuknięcie otwiera przegląd zamiast zmieniać slajd. */
const LONG_PRESS_MIN_DURATION = 600;

export type SlideGesture = 'next' | 'previous' | 'overview';

export interface PointerTrace {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  durationMs: number;
  viewportWidth: number;
}

/**
 * Sterowanie jak w slajdach: przewinięcie w lewo → dalej, w prawo → wstecz; stuknięcie w lewą
 * tercję ekranu → wstecz, w resztę → dalej; przytrzymanie → przegląd. `null`, gdy to nic z tego.
 */
export function classifySlideGesture(trace: PointerTrace): SlideGesture | null {
  const deltaX = trace.endX - trace.startX;
  const deltaY = trace.endY - trace.startY;
  if (
    Math.abs(deltaX) >= SWIPE_MIN_DISTANCE &&
    Math.abs(deltaX) > Math.abs(deltaY)
  ) {
    return deltaX < 0 ? 'next' : 'previous';
  }
  if (Math.hypot(deltaX, deltaY) > TAP_MAX_DISTANCE) {
    return null;
  }
  if (trace.durationMs >= LONG_PRESS_MIN_DURATION) {
    return 'overview';
  }
  return trace.endX < trace.viewportWidth / 3 ? 'previous' : 'next';
}
