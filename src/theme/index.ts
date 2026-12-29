export const lightColors = {
  background: '#F0F7F5', surface: '#FFFFFF', text: '#123B40',
  body: '#315357', muted: '#506C70', border: '#C4DAD6',
  primary: '#08777B', onPrimary: '#FFFFFF', danger: '#B42318',
  subtle: '#DCEEEA', accentSurface: '#D4EEEA',
  highlight: '#12C8CD', onHighlight: '#123B40',
  surfaceRaised: '#F8FCFB',
} as const;

export type ThemeColors = { readonly [K in keyof typeof lightColors]: string };
export type ThemeMode = 'light' | 'dark';

export const darkColors: ThemeColors = {
  background: '#10282D', surface: '#19383D', text: '#EAF7F5',
  body: '#D4E9E6', muted: '#A4C1C2', border: '#386168',
  primary: '#16C9D0', onPrimary: '#10282D', danger: '#FFB4AB',
  subtle: '#24494E', accentSurface: '#205056',
  highlight: '#16C9D0', onHighlight: '#10282D',
  surfaceRaised: '#24494E',
};

/** Light defaults for non-UI callers. Rendered UI reads colors from useTheme. */
export const colors: ThemeColors = lightColors;
export const themes = { light: lightColors, dark: darkColors } as const;

/** Fixed high-contrast colors over live camera previews. */
export const cameraColors = {
  backdrop: '#101318', panel: '#141C30', white: '#FFFFFF',
  controlText: '#202838', action: '#2563EB', danger: '#B42318',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 18, xl: 24, pill: 999 } as const;
/** Subtle elevation for surfaces; borders remain visible in dark mode. */
export const shadows = {
  card: {
    shadowColor: '#123B40', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12, shadowRadius: 5, elevation: 2,
  },
  raised: {
    shadowColor: '#123B40', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18, shadowRadius: 9, elevation: 4,
  },
} as const;
export const typography = {
  display: { fontSize: 34, fontWeight: '700' },
  heading: { fontSize: 28, fontWeight: '700' },
  title: { fontSize: 22, fontWeight: '700' },
  label: { fontSize: 15, fontWeight: '600' },
  body: { fontSize: 16, fontWeight: '400' },
  caption: { fontSize: 14, fontWeight: '400' },
} as const;
export const touchTarget = 48;
