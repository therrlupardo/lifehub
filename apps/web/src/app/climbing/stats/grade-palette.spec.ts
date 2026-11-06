import { gradePalette } from './grade-palette';

function styleWith(tokens: Record<string, string>): CSSStyleDeclaration {
  return {
    getPropertyValue: (name: string) => tokens[name] ?? '',
  } as CSSStyleDeclaration;
}

const LIGHT = styleWith({
  '--lh-grade-hues': '300 260 200 150 85',
  '--lh-grade-chroma': '0.15',
  '--lh-grade-lightness': '0.47 0.72',
});

describe('gradePalette', () => {
  it('walks violet → gold with alternating lightness (validated 8-grade ramp)', () => {
    expect(gradePalette(8, LIGHT)).toEqual([
      '#6941a1',
      '#8e9aff',
      '#005bab',
      '#00bae1',
      '#007367',
      '#3bc07e',
      '#4d6600',
      '#cf9b00',
    ]);
  });

  it('always ends on the light gold step, whatever the grade count', () => {
    expect(gradePalette(3, LIGHT)[2]).toBe('#cf9b00');
    expect(gradePalette(13, LIGHT)[12]).toBe('#cf9b00');
  });

  it('follows the dark-scheme lightness token', () => {
    const dark = styleWith({
      '--lh-grade-hues': '300 260 200 150 85',
      '--lh-grade-chroma': '0.15',
      '--lh-grade-lightness': '0.58 0.84',
    });
    expect(gradePalette(8, dark)[7]).toBe('#f7c243');
  });

  it('uses the gold end for a single grade', () => {
    expect(gradePalette(1, LIGHT)).toEqual(['#cf9b00']);
  });

  it('warns and falls back to the default ramp when tokens are missing', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(gradePalette(8, styleWith({}))).toEqual(gradePalette(8, LIGHT));
    expect(warn).toHaveBeenCalledTimes(3);
    warn.mockRestore();
  });
});
