import type { JSX } from 'react';
import { useState } from 'react';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthNavigator } from './src/navigation/AuthNavigator';
import { HydrationGate } from './src/navigation/HydrationGate';
import { notifyNativeSplashReady } from './src/native/splashReadiness';
import { PrivateNavigator } from './src/navigation/PrivateNavigator';
import { useAuthStore } from './src/store/useAuthStore';
import { ThemeProvider, ThemeStatusBar, useTheme } from './src/theme/ThemeContext';

function SessionNavigation() {
  const currentUserId = useAuthStore(state => state.currentUserId);
  const [isGuest, setIsGuest] = useState(false);
  const { mode, colors } = useTheme();
  const base = mode === 'dark' ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...base,
    colors: {
      ...base.colors, primary: colors.primary, background: colors.background,
      card: colors.surface, text: colors.text, border: colors.border, notification: colors.danger,
    },
  };

  return (
    <NavigationContainer theme={navigationTheme}>
      {isGuest ? (
        <PrivateNavigator isGuest onExitGuest={() => setIsGuest(false)} />
      ) : currentUserId === null ? (
        <AuthNavigator onContinueAsGuest={() => setIsGuest(true)} />
      ) : (
        <PrivateNavigator key={currentUserId} />
      )}
    </NavigationContainer>
  );
}

function ThemedApp(): JSX.Element {
  return (
    <>
      <ThemeStatusBar />
      <HydrationGate onRenderable={notifyNativeSplashReady}>
        <SessionNavigation />
      </HydrationGate>
    </>
  );
}

function App(): JSX.Element {
  return (
    <SafeAreaProvider>
      <ThemeProvider><ThemedApp /></ThemeProvider>
    </SafeAreaProvider>
  );
}

export default App;
