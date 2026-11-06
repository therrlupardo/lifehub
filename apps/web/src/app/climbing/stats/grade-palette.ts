/** Fallbacks matching `_tokens.scss`, used when a token is missing. */
const DEFAULT_HUES = [300, 260, 200, 150, 85];
const DEFAULT_CHROMA = 0.15;
const DEFAULT_LIGHTNESS: [number, number] = [0.47, 0.72];

type Rgb = [number, number, number];

/**
 * `count` colours, one per grade in rank order, for the stacked grade chart.
 * The hue walks the theme's path (`--lh-grade-hues`: violet → blue → teal →
 * green → gold), so order reads from the colour; the lightness alternates
 * between the two `--lh-grade-lightness` steps, so every pair of stacked
 * neighbours stays apart for every colour-vision type. The hardest grade is
 * always the light step — bright gold. Chart.js draws on a canvas, so the
 * tokens are resolved to concrete hex here rather than passed as `var(...)`.
 */
export function gradePalette(
  count: number,
  rootStyle: CSSStyleDeclaration,
): string[] {
  const hues = readNumbers(rootStyle, '--lh-grade-hues', DEFAULT_HUES);
  const [chroma] = readNumbers(rootStyle, '--lh-grade-chroma', [
    DEFAULT_CHROMA,
  ]);
  const [deep, light] = readNumbers(
    rootStyle,
    '--lh-grade-lightness',
    DEFAULT_LIGHTNESS,
  );
  return Array.from({ length: count }, (_, i) => {
    const position = count === 1 ? 1 : i / (count - 1);
    const lightness = (count - 1 - i) % 2 === 0 ? light : deep;
    return toHex(oklchToRgb(lightness, chroma, sampleHue(hues, position)));
  });
}

/** Space-separated numbers of a token, or `fallback` (with a warning). */
function readNumbers(
  rootStyle: CSSStyleDeclaration,
  name: string,
  fallback: readonly number[],
): number[] {
  const raw = rootStyle.getPropertyValue(name).trim();
  const values = raw.split(/\s+/).map(Number);
  if (!raw || values.length < fallback.length || values.some(Number.isNaN)) {
    console.warn(`Grade palette: ${name} is "${raw}", using defaults`);
    return [...fallback];
  }
  return values;
}

/** Linear interpolation along the hue path at `position` ∈ [0, 1]. */
function sampleHue(hues: number[], position: number): number {
  const scaled = position * (hues.length - 1);
  const lower = Math.min(Math.floor(scaled), hues.length - 2);
  const weight = scaled - lower;
  return hues[lower] + (hues[lower + 1] - hues[lower]) * weight;
}

/** OKLCH → sRGB (0–255, clamped to gamut). */
function oklchToRgb(lightness: number, chroma: number, hue: number): Rgb {
  const radians = (hue * Math.PI) / 180;
  const a = chroma * Math.cos(radians);
  const b = chroma * Math.sin(radians);
  const long = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const medium = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const short = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linear = [
    4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short,
    -1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short,
    -0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short,
  ];
  return linear.map((channel) => {
    const clamped = Math.min(1, Math.max(0, channel));
    const encoded =
      clamped <= 0.0031308
        ? 12.92 * clamped
        : 1.055 * clamped ** (1 / 2.4) - 0.055;
    return Math.round(encoded * 255);
  }) as Rgb;
}

function toHex(rgb: Rgb): string {
  return `#${rgb.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}
