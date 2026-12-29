import type { ThemeColors } from '../theme';
import { useThemeStyles } from '../theme/ThemeContext';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuthStore } from '../store/useAuthStore';
import { useJournalStore } from '../store/useJournalStore';
import { useShoppingStore } from '../store/useShoppingStore';
import { useRecipesStore } from '../store/useRecipesStore';
import { useFavoritesStore } from '../store/useFavoritesStore';
import { migrateLegacyFavorites } from '../store/migrateFavorites';

type HydrationGateProps = { children: ReactNode; onRenderable?: () => void };
type GateStatus = 'loading' | 'ready' | 'error';

const stores = [
  useAuthStore.persist,
  useShoppingStore.persist,
  useJournalStore.persist,
  useRecipesStore.persist,
  useFavoritesStore.persist,
];

const isReady = () => stores.every(store => store.hasHydrated());

export function HydrationGate({ children, onRenderable }: HydrationGateProps) {
  const styles = useThemeStyles(createStyles);

  const [status, setStatus] = useState<GateStatus>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    let migrationStarted = false;
    const checkReady = () => {
      if (!active || migrationStarted || !isReady()) return;
      migrationStarted = true;
      void migrateLegacyFavorites().then(
        () => { if (active) setStatus('ready'); },
        () => { if (active) setStatus('error'); },
      );
    };
    const unsubscribe = stores.map(store => store.onFinishHydration(checkReady));
    checkReady();

    // MMKV reads are synchronous. Retry incomplete hydration so its outcome
    // is observable even if the initial hydration failed before mounting.
    if (!isReady()) {
      void Promise.all(stores.filter(store => !store.hasHydrated()).map(store => store.rehydrate()))
        .then(() => {
          if (active) {
            if (isReady()) checkReady();
            else setStatus('error');
          }
        })
        .catch(() => {
          if (active) {
            setStatus('error');
          }
        });
    }

    return () => {
      active = false;
      unsubscribe.forEach(stop => stop());
    };
  }, [attempt]);

  // Android must release the pre-draw hold without waiting for a drawn frame.
  useEffect(() => {
    if (status !== 'loading' && Platform.OS !== 'ios') onRenderable?.();
  }, [status, onRenderable]);

  // iOS keeps a native overlay until the renderable root has laid out.
  const onLayout = Platform.OS === 'ios' && status !== 'loading' ? onRenderable : undefined;
  if (status === 'ready') {
    return (
      <View key="ready" collapsable={false} style={styles.root} {...(onLayout ? { onLayout } : {})}>
        {children}
      </View>
    );
  }

  return (
    <View key={status} collapsable={false} style={styles.screen} {...(onLayout ? { onLayout } : {})}>
      {status === 'loading' ? (
        <>
          <ActivityIndicator accessibilityLabel="Loading local data" />
          <Text accessibilityLiveRegion="polite" style={styles.text}>Loading local data…</Text>
        </>
      ) : (
        <>
          <Text accessibilityLiveRegion="polite" style={styles.text}>
            Local data could not be loaded. Please try again.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setStatus('loading');
              setAttempt(value => value + 1);
            }}
            style={styles.button}>
            <Text style={styles.buttonText}>Try again</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  screen: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  text: { color: colors.text, textAlign: 'center' },
  button: { backgroundColor: colors.primary, borderRadius: 8, padding: 14 },
  buttonText: { color: colors.onPrimary, fontWeight: '600' },
});
