import type { ThemeColors } from '../theme';
import { useTheme, useThemeStyles } from '../theme/ThemeContext';
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { AppLayout } from '../components/templates/AppLayout';
import { AppButton } from '../components/atoms/AppButton';
import { AppText } from '../components/atoms/AppText';
import { radius, shadows, spacing, touchTarget } from '../theme';
import { useAuthStore } from '../store/useAuthStore';
import { useRecipesStore, useUserRecipes } from '../store/useRecipesStore';
import { useFavoriteRecipes } from '../store/useFavoritesStore';
import { useAverageRating, useJournalEntries } from '../store/useJournalStore';
import { useRecipeCatalogue } from '../hooks/useRecipeCatalogue';

export function ProfileScreen() {
  const { mode, setMode, colors } = useTheme();
  const styles = useThemeStyles(createStyles);

  const user = useAuthStore(state => state.users.find(item => item.id === state.currentUserId));
  const logout = useAuthStore(state => state.logout);
  const createdRecipes = useUserRecipes();
  const favoriteRecipes = useFavoriteRecipes();
  const { status: catalogueStatus, retry: retryCatalogue } = useRecipeCatalogue();
  const entries = useJournalEntries();
  const averageRating = useAverageRating();
  const simulateErrors = useRecipesStore(state => state.simulateRepositoryErrors);
  const setSimulateErrors = useRecipesStore(state => state.setSimulateRepositoryErrors);

  return (
    <AppLayout padded>
      <ScrollView contentContainerStyle={styles.screen}>
      <AppText accessibilityRole="header" variant="display">Profile</AppText>
      {user ? (
        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <AppText variant="heading" style={styles.avatarText}>{Array.from(user.name.trim())[0]?.toLocaleUpperCase() ?? '•'}</AppText>
          </View>
          <View style={styles.identity}>
          <AppText variant="caption">Name</AppText>
          <AppText variant="title">{user.name}</AppText>
          <AppText variant="caption">Email</AppText>
          <AppText>{user.email}</AppText>
          </View>
        </View>
      ) : (
        <AppText accessibilityRole="alert">Your profile could not be found. Please log in again.</AppText>
      )}
      {user && (
        <View style={styles.card}>
          <AppText variant="label">Your statistics</AppText>
          <AppText style={styles.stat}>Recipes created: {createdRecipes.length}</AppText>
          {catalogueStatus === 'success' ? (
            <AppText style={styles.stat}>Favorite recipes: {favoriteRecipes.length}</AppText>
          ) : catalogueStatus === 'error' ? (
            <>
              <AppText>Could not load favorite recipes.</AppText>
              <AppButton label="Retry loading favorites" onPress={retryCatalogue} variant="link" />
            </>
          ) : <AppText>Loading favorite recipes…</AppText>}
          <AppText style={styles.stat}>Journal entries: {entries.length}</AppText>
          <AppText style={styles.stat}>Average journal rating: {averageRating === null ? '—' : `${averageRating.toFixed(1)} / 5`}</AppText>
        </View>
      )}
      <View style={styles.card}>
        <AppText variant="label">Appearance</AppText>
        <View style={styles.options}>
        {(['light', 'dark'] as const).map(option => (
          <Pressable key={option} accessibilityRole="radio" accessibilityLabel={`${option === 'light' ? 'Light' : 'Dark'} theme`}
            accessibilityState={{ checked: mode === option }} onPress={() => setMode(option)}
            style={[styles.option, mode === option && styles.selectedOption]}>
            <AppText style={mode === option ? styles.selectedText : styles.optionText}>
              {mode === option ? '● ' : '○ '}{option === 'light' ? 'Light' : 'Dark'}
            </AppText>
          </Pressable>
        ))}
        </View>
      </View>
      <View style={styles.card}>
        <View style={styles.settingRow}>
          <AppText variant="label" style={styles.settingLabel}>Simulate repository errors</AppText>
          <Switch accessibilityLabel="Simulate repository errors" accessibilityRole="switch"
            value={simulateErrors} onValueChange={setSimulateErrors}
            trackColor={{ true: colors.primary }} />
        </View>
        <AppText variant="caption">Allow occasional simulated failures when loading recipes.</AppText>
      </View>
      <AppButton label="Log out" onPress={logout} />
      </ScrollView>
    </AppLayout>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  screen: { gap: spacing.lg },
  card: { ...shadows.card, backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.xl, borderWidth: 1, padding: spacing.lg, gap: spacing.sm },
  profileCard: { ...shadows.card, flexDirection: 'row', alignItems: 'center', gap: spacing.lg,
    backgroundColor: colors.accentSurface, borderColor: colors.border, borderWidth: 1,
    borderRadius: radius.xl, padding: spacing.lg },
  avatar: { width: 64, height: 64, borderRadius: radius.pill, backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.onPrimary },
  identity: { flex: 1, gap: spacing.xs },
  stat: { backgroundColor: colors.subtle, borderRadius: radius.md, padding: spacing.md },
  options: { flexDirection: 'row', gap: spacing.xs, backgroundColor: colors.subtle,
    borderRadius: radius.pill, padding: spacing.xs },
  option: { flex: 1, minHeight: touchTarget, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  selectedOption: { backgroundColor: colors.primary },
  selectedText: { color: colors.onPrimary },
  optionText: { color: colors.body },
  settingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  settingLabel: { flex: 1 },
});
