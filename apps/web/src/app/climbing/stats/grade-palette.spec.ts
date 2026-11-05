import { gradePalette } from './grade-palette';

function styleWith(shades: Record<number, string>): CSSStyleDeclaration {
  return {
    getPropertyValue: (name: string) =>
      shades[Number(name.replace('--p-primary-', ''))] ?? '',
  } as CSSStyleDeclaration;
}

const RAMP = styleWith({
  200: '#a0a0a0',
  300: '#909090',
  400: '#808080',
  500: '#707070',
  600: '#606060',
  700: '#505050',
  800: '#404040',
});

describe('gradePalette', () => {
  it('spans the ramp from light to deep', () => {
    expect(gradePalette(3, RAMP, false)).toEqual([
      '#a0a0a0',
      '#707070',
      '#404040',
    ]);
  });

  it('interpolates between shades', () => {
    expect(gradePalette(13, RAMP, false)[1]).toBe('#989898');
  });

  it('reverses for the dark scheme', () => {
    expect(gradePalette(2, RAMP, true)).toEqual(['#404040', '#a0a0a0']);
  });

  it('uses the middle shade for a single grade', () => {
    expect(gradePalette(1, RAMP, false)).toEqual(['#707070']);
  });

  it('warns and cycles raw shades when the ramp is not hex', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const palette = gradePalette(
      2,
      styleWith({ 200: 'oklch(0.9 0.1 160)' }),
      false,
    );
    expect(palette).toEqual(['oklch(0.9 0.1 160)', '']);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
