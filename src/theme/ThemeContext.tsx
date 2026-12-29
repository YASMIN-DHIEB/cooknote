import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { StatusBar } from 'react-native';
import { zustandStorage } from '../store/storage';
import { radius, shadows, spacing, themes, touchTarget, typography, type ThemeMode, type ThemeColors } from './index';

const THEME_KEY = 'theme-mode';

type ThemeContextValue = {
  mode: ThemeMode;
  colors: ThemeColors;
  spacing: typeof spacing;
  radius: typeof radius;
  shadows: typeof shadows;
  typography: typeof typography;
  touchTarget: number;
  setMode: (mode: ThemeMode) => void;
};

// Standalone components also render legibly in light mode outside the app tree.
const ThemeContext = createContext<ThemeContextValue>({
  mode: 'light', colors: themes.light, spacing, radius, shadows, typography, touchTarget,
  setMode: () => { throw new Error('ThemeProvider is required to change the theme.'); },
});

function readMode(): ThemeMode {
  try {
    // The existing MMKV adapter reads synchronously.
    const value = zustandStorage.getItem(THEME_KEY);
    return value === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setCurrentMode] = useState<ThemeMode>(readMode);
  const setMode = useCallback((next: ThemeMode) => {
    setCurrentMode(next);
    try {
      const result = zustandStorage.setItem(THEME_KEY, next);
      if (result instanceof Promise) void result.catch(error => console.warn('Could not save theme', error));
    } catch (error) {
      console.warn('Could not save theme', error);
    }
  }, []);
  const value = useMemo(() => ({
    mode, colors: themes[mode], spacing, radius, shadows, typography, touchTarget, setMode,
  }), [mode, setMode]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}

export function ThemeStatusBar() {
  const { mode } = useTheme();
  return <StatusBar barStyle={mode === 'dark' ? 'light-content' : 'dark-content'} />;
}

/** Build styles once per theme change using the component's stable style factory. */
export function useThemeStyles<T>(factory: (colors: ThemeColors) => T): T {
  const { colors } = useTheme();
  return useMemo(() => factory(colors), [colors, factory]);
}
