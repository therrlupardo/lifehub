/**
 * Primary-ramp shades the grade palette spans — the near-white and near-black
 * ends are skipped so every segment stays visible on both backgrounds.
 */
const RAMP_SHADES = [200, 300, 400, 500, 600, 700, 800];

type Rgb = [number, number, number];

/**
 * `count` sequential colours from the theme's primary ramp, one per grade in
 * rank order: easy grades light, hard ones deep. `reversed` flips the ramp for
 * the dark scheme, where the deep end is the low-contrast one. Chart.js draws
 * on a canvas, so the CSS custom properties are resolved to concrete colours
 * here rather than passed as `var(...)`.
 */
export function gradePalette(
  count: number,
  rootStyle: CSSStyleDeclaration,
  reversed: boolean,
): string[] {
  const shades = RAMP_SHADES.map((shade) =>
    rootStyle.getPropertyValue(`--p-primary-${shade}`).trim(),
  );
  const stops = shades.map(parseHex);
  if (stops.some((stop) => stop === null)) {
    console.warn(
      'Grade palette: primary ramp is not plain hex, cycling raw shades',
      shades,
    );
    return Array.from({ length: count }, (_, i) => shades[i % shades.length]);
  }
  const ramp = reversed ? (stops as Rgb[]).reverse() : (stops as Rgb[]);
  return Array.from({ length: count }, (_, i) =>
    toHex(sampleRamp(ramp, count === 1 ? 0.5 : i / (count - 1))),
  );
}

/** Linear interpolation along the ramp at `position` ∈ [0, 1]. */
function sampleRamp(ramp: Rgb[], position: number): Rgb {
  const scaled = position * (ramp.length - 1);
  const lower = Math.floor(scaled);
  const upper = Math.min(lower + 1, ramp.length - 1);
  const weight = scaled - lower;
  return ramp[lower].map((channel, i) =>
    Math.round(channel + (ramp[upper][i] - channel) * weight),
  ) as Rgb;
}

function parseHex(value: string): Rgb | null {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(value);
  return match
    ? [
        Number.parseInt(match[1], 16),
        Number.parseInt(match[2], 16),
        Number.parseInt(match[3], 16),
      ]
    : null;
}

function toHex(rgb: Rgb): string {
  return `#${rgb.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}
