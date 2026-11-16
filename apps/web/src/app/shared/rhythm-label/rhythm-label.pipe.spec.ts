import { RhythmLabelPipe } from './rhythm-label.pipe';

describe('RhythmLabelPipe', () => {
  const pipe = new RhythmLabelPipe();

  it('describes a Rytm like formatRhythm', () => {
    expect(pipe.transform({ type: 'weekdays', weekdays: [5, 6] })).toBe(
      'Weekend',
    );
    expect(pipe.transform({ type: 'monthDays', days: [10] })).toBe(
      'Co miesiąc: 10.',
    );
  });
});
