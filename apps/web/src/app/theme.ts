import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';

/**
 * PrimeNG Aura retinted to the aurora skin (prototype 021). The visual identity
 * is expressed through the theme first: violet primary plus custom surface,
 * content, text, form-field and overlay tokens for both colour schemes, so
 * components inherit the skin instead of being hand-restyled. Dark mode follows
 * the system preference (see `darkModeSelector: 'system'` in app.config).
 */
export const AuroraPreset = definePreset(Aura, {
  semantic: {
    primary: {
      50: '{violet.50}',
      100: '{violet.100}',
      200: '{violet.200}',
      300: '{violet.300}',
      400: '{violet.400}',
      500: '{violet.500}',
      600: '{violet.600}',
      700: '{violet.700}',
      800: '{violet.800}',
      900: '{violet.900}',
      950: '{violet.950}',
    },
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
        surface: {
          0: '#ffffff',
          50: '#12141c',
          100: '#11131b',
          200: '#171922',
          300: '#1e2130',
          400: '#2a2e40',
          500: '#3a4056',
          600: '#565d78',
          700: '#8b93ad',
          800: '#c2c8d8',
          900: '#12131a',
          950: '#08090f',
        },
        content: {
          background: 'rgba(20,22,32,0.72)',
          borderColor: 'color-mix(in srgb, {primary.400}, transparent 82%)',
          color: '{text.color}',
        },
        overlay: {
          select: {
            background: 'rgba(16,18,26,0.94)',
            borderColor: 'color-mix(in srgb, {primary.400}, transparent 78%)',
          },
          popover: {
            background: 'rgba(16,18,26,0.94)',
            borderColor: 'color-mix(in srgb, {primary.400}, transparent 78%)',
          },
          modal: {
            background: 'rgba(12,13,20,0.96)',
            borderColor: 'color-mix(in srgb, {primary.400}, transparent 80%)',
          },
        },
        formField: {
          background: 'rgba(255,255,255,0.04)',
          borderColor: 'color-mix(in srgb, {primary.400}, transparent 78%)',
          color: '{surface.0}',
          placeholderColor: '{surface.700}',
        },
        text: {
          color: 'rgba(255,255,255,0.92)',
          mutedColor: '{surface.700}',
        },
      },
    },
  },
});
