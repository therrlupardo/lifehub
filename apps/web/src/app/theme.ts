import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';

// Single swap-point for the app accent. Any @primeuix/themes ramp name works
// (emerald, indigo, sky, violet, ...). Change this one line to retint the app.
const PRIMARY_RAMP = 'emerald';

// Build the 50..950 primary map programmatically so the ramp isn't hand-repeated.
const PRIMARY_SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
const primary = Object.fromEntries(
  PRIMARY_SHADES.map((shade) => [shade, `{${PRIMARY_RAMP}.${shade}}`]),
);

/**
 * PrimeNG Aura retinted to the aurora skin (prototype 021). The visual identity
 * is expressed through the theme first: emerald primary plus custom surface,
 * content, text, form-field and overlay tokens for both colour schemes, so
 * components inherit the skin instead of being hand-restyled. Dark mode is
 * class-driven (see `darkModeSelector: '.lh-dark'` in app.config).
 */
export const AuroraPreset = definePreset(Aura, {
  semantic: {
    primary,
    colorScheme: {
      light: {
        surface: {
          0: '#ffffff',
          50: '#f8fafc',
          100: '#f1f5f9',
          200: '#e5e9f0',
          300: '#d3d9e3',
          400: '#aab2c0',
          500: '#7c8698',
          600: '#5b6473',
          700: '#434a57',
          800: '#2b303a',
          900: '#1a1e26',
          950: '#0f1218',
        },
        content: { background: '#ffffff', borderColor: '{surface.200}' },
        text: { color: '{surface.800}', mutedColor: '{surface.500}' },
        formField: { background: '{surface.0}', borderColor: '{surface.300}' },
      },
      dark: {
        // Aura's component tokens use `light-dark(...)` and pick the DARK branch
        // from this ramp, so it must stay MONOTONIC light→dark (0 lightest, 950
        // darkest) exactly like the light ramp — Aura already inverts per token.
        // Aura reads e.g. secondary-button/text color from `surface.400` (must be
        // light) and hover/checked backgrounds from `surface.800` (must be dark);
        // a non-monotonic ramp silently breaks button/toggle/dropdown contrast.
        surface: {
          0: '#ffffff',
          50: '#f5f7fb',
          100: '#e8ecf4',
          200: '#ccd3e1',
          300: '#a7b0c4',
          400: '#818ba3',
          500: '#5c6478',
          600: '#434b5e',
          700: '#2c3345',
          800: '#1b2130',
          900: '#12131c',
          950: '#08090f',
        },
        // Panels and overlays are OPAQUE in dark: translucency let scrolled
        // content / the aurora glow bleed through (dropdowns, sticky footer),
        // which read as visual noise. The glow still frames them via the page bg.
        content: {
          background: '#14161f',
          borderColor: 'color-mix(in srgb, {primary.400}, transparent 82%)',
          color: '{text.color}',
        },
        overlay: {
          select: {
            background: '#111420',
            borderColor: 'color-mix(in srgb, {primary.400}, transparent 78%)',
          },
          popover: {
            background: '#111420',
            borderColor: 'color-mix(in srgb, {primary.400}, transparent 78%)',
          },
          modal: {
            background: '#0e0f18',
            borderColor: 'color-mix(in srgb, {primary.400}, transparent 80%)',
          },
        },
        formField: {
          background: 'rgba(255,255,255,0.04)',
          borderColor: 'color-mix(in srgb, {primary.400}, transparent 78%)',
          color: '{surface.0}',
          placeholderColor: '{surface.500}',
        },
        text: {
          color: 'rgba(255,255,255,0.92)',
          mutedColor: '{surface.400}',
        },
      },
    },
  },
});
