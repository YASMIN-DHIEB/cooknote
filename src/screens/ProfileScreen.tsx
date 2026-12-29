import type { ThemeColors } from '../theme';
import { useTheme, useThemeStyles } from '../theme/ThemeContext';
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { AppLayout } from '../components/templates/AppLayout';
import { AppButton } from '../components/atoms/AppButton';
import { AppText } from '../components/atoms/AppText';
import { radius, spacing } from '../theme';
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
      <AppText accessibilityRole="header" variant="heading">Profile</AppText>
      {user ? (
        <View style={styles.card}>
          <AppText variant="caption">Name</AppText>
          <AppText>{user.name}</AppText>
          <AppText variant="caption">Email</AppText>
          <AppText>{user.email}</AppText>
        </View>
      ) : (
        <AppText accessibilityRole="alert">Your profile could not be found. Please log in again.</AppText>
      )}
      {user && (
        <View style={styles.card}>
          <AppText variant="label">Your statistics</AppText>
          <AppText>Recipes created: {createdRecipes.length}</AppText>
          {catalogueStatus === 'success' ? (
            <AppText>Favorite recipes: {favoriteRecipes.length}</AppText>
          ) : catalogueStatus === 'error' ? (
            <>
              <AppText>Could not load favorite recipes.</AppText>
              <AppButton label="Retry loading favorites" onPress={retryCatalogue} variant="link" />
            </>
          ) : <AppText>Loading favorite recipes…</AppText>}
          <AppText>Journal entries: {entries.length}</AppText>
          <AppText>Average journal rating: {averageRating === null ? '—' : `${averageRating.toFixed(1)} / 5`}</AppText>
        </View>
      )}
      <View style={styles.card}>
        <AppText variant="label">Appearance</AppText>
        {(['light', 'dark'] as const).map(option => (
          <Pressable key={option} accessibilityRole="radio" accessibilityLabel={`${option === 'light' ? 'Light' : 'Dark'} theme`}
            accessibilityState={{ checked: mode === option }} onPress={() => setMode(option)} style={styles.option}>
            <AppText>{mode === option ? '● ' : '○ '}{option === 'light' ? 'Light' : 'Dark'}</AppText>
          </Pressable>
        ))}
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
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, borderWidth: 1, padding: spacing.lg, gap: spacing.sm },
  option: { minHeight: 48, justifyContent: 'center' },
  settingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  settingLabel: { flex: 1 },
});
