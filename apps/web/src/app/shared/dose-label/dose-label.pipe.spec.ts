import { DoseLabelPipe } from './dose-label.pipe';

describe('DoseLabelPipe', () => {
  const pipe = new DoseLabelPipe();

  it('formats a timed dose in seconds', () => {
    expect(pipe.transform({ durationS: 45, reps: null })).toBe('45 s');
  });

  it('formats a rep-based dose', () => {
    expect(pipe.transform({ durationS: null, reps: 8 })).toBe('8 powt.');
  });
});
