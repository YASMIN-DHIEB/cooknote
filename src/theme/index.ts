export const lightColors = {
  background: '#F8FAFD', surface: '#FFFFFF', text: '#141C30',
  body: '#354052', muted: '#596579', border: '#D9DFE8',
  primary: '#2563EB', onPrimary: '#FFFFFF', danger: '#B42318',
  subtle: '#E8ECF2', accentSurface: '#EAF1FF',
} as const;

export type ThemeColors = { readonly [K in keyof typeof lightColors]: string };
export type ThemeMode = 'light' | 'dark';

export const darkColors: ThemeColors = {
  background: '#101722', surface: '#1B2534', text: '#F1F5FC',
  body: '#D9E2F0', muted: '#ACB9CD', border: '#405068',
  primary: '#80AAFF', onPrimary: '#102447', danger: '#FFB4AB',
  subtle: '#29364A', accentSurface: '#20375B',
};

/** Light defaults for non-UI callers. Rendered UI reads colors from useTheme. */
export const colors: ThemeColors = lightColors;
export const themes = { light: lightColors, dark: darkColors } as const;

/** Fixed high-contrast colors over live camera previews. */
export const cameraColors = {
  backdrop: '#101318', panel: '#141C30', white: '#FFFFFF',
  controlText: '#202838', action: '#2563EB', danger: '#B42318',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24 } as const;
export const radius = { sm: 8, md: 10, lg: 14, xl: 20 } as const;
export const typography = {
  heading: { fontSize: 28, fontWeight: '700' },
  title: { fontSize: 22, fontWeight: '700' },
  label: { fontSize: 15, fontWeight: '600' },
  body: { fontSize: 16, fontWeight: '400' },
  caption: { fontSize: 14, fontWeight: '400' },
} as const;
export const touchTarget = 48;
