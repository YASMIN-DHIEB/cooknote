import type { ThemeColors } from '../theme';
import { useThemeStyles } from '../theme/ThemeContext';
import { useState, type JSX } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AppLayout } from '../components/templates/AppLayout';
import { radius, shadows, spacing, typography } from '../theme';
import type { Recipe } from '../types/recipe';
import { RecipeImage } from '../components/atoms/RecipeImage';
import { FeedbackState } from '../components/molecules/FeedbackState';

type MyRecipesScreenProps = {
  favoriteRecipes: Recipe[];
  createdRecipes: Recipe[];
  onCreate?: () => void;
  onSelectRecipe?: (recipeId: string) => void;
  catalogueNotice?: { status: 'loading' | 'error'; retry: () => void };
};

type RecipeSegment = 'favorites' | 'created';

const SEGMENTS: readonly { id: RecipeSegment; label: string }[] = [
  { id: 'favorites', label: 'Favorites' },
  { id: 'created', label: 'Created by me' },
];

export function MyRecipesScreen({
  favoriteRecipes,
  createdRecipes,
  onCreate,
  onSelectRecipe,
  catalogueNotice,
}: MyRecipesScreenProps): JSX.Element {
  const styles = useThemeStyles(createStyles);
  const [segment, setSegment] = useState<RecipeSegment>('favorites');
  const recipes = segment === 'favorites' ? favoriteRecipes : createdRecipes;
  const emptyMessage = segment === 'favorites'
    ? 'You have not saved any favorite recipes yet.'
    : 'You have not created any recipes yet.';

  return (
    <AppLayout>
      <View style={styles.header}>
        <View style={styles.intro}>
          <Text accessibilityRole="header" style={styles.heading}>My recipes</Text>
          <Text style={styles.subtitle}>Your saved favorites and personal creations.</Text>
        </View>
        {onCreate && (
          <Pressable accessibilityRole="button" onPress={onCreate} style={styles.createButton}>
            <Text style={styles.createButtonText}>Create recipe</Text>
          </Pressable>
        )}
        <View style={styles.segments}>
          {SEGMENTS.map(({ id, label }) => (
            <Pressable
              key={id}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected: segment === id }}
              onPress={() => setSegment(id)}
              style={[styles.segment, segment === id && styles.selectedSegment]}>
              <Text style={[styles.segmentText, segment === id && styles.selectedSegmentText]}>{label}</Text>
            </Pressable>
          ))}
        </View>
        {segment === 'favorites' && catalogueNotice && (
          catalogueNotice.status === 'loading'
            ? <FeedbackState loading message="Loading remaining favorite recipes…" />
            : <FeedbackState message="Some favorite recipes couldn’t be loaded." actionLabel="Try again" onAction={catalogueNotice.retry} />
        )}
      </View>
      <FlatList<Recipe>
        data={recipes}
        contentContainerStyle={styles.listContent}
        keyExtractor={(recipe) => recipe.id}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            disabled={!onSelectRecipe}
            onPress={() => onSelectRecipe?.(item.id)}
            style={styles.recipeCard}>
            <RecipeImage accessibilityLabel={`${item.title} photo`} imagePath={item.image} style={styles.recipeImage} />
            <View style={styles.recipeContent}>
              <Text style={styles.recipeTitle}>{item.title}</Text>
              <View style={styles.recipeDetails}>
                <Text style={styles.recipeDetail}>{item.category}</Text>
                <Text style={styles.recipeDetail}>{item.difficulty}</Text>
                <Text style={styles.recipeDetail}>Prep {item.prepTimeMinutes} min</Text>
              </View>
            </View>
          </Pressable>
        )}
        ListEmptyComponent={segment === 'favorites' && catalogueNotice ? undefined : (
          <View style={styles.emptyCard}>
            <Text accessible={false} importantForAccessibility="no" style={styles.emptyIcon}>
              {segment === 'favorites' ? '☆' : '🍽️'}
            </Text>
            <Text style={styles.emptyMessage}>{emptyMessage}</Text>
          </View>
        )}
      />
    </AppLayout>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  header: { paddingHorizontal: 20, paddingTop: spacing.lg, paddingBottom: spacing.md, gap: spacing.md },
  intro: { gap: spacing.xs },
  heading: { ...typography.display, color: colors.text },
  subtitle: { ...typography.body, color: colors.muted },
  createButton: { backgroundColor: colors.primary, borderRadius: radius.pill, minHeight: 48, justifyContent: 'center', paddingHorizontal: spacing.lg },
  createButtonText: { ...typography.label, color: colors.onPrimary, textAlign: 'center' },
  segments: {
    flexDirection: 'row', gap: spacing.xs, backgroundColor: colors.subtle,
    borderRadius: radius.pill, padding: spacing.xs,
  },
  segment: {
    flex: 1, minHeight: 48, justifyContent: 'center', alignItems: 'center',
    borderRadius: radius.pill, padding: spacing.sm,
  },
  selectedSegment: { backgroundColor: colors.primary },
  segmentText: { color: colors.text, fontWeight: '600', textAlign: 'center' },
  selectedSegmentText: { color: colors.onPrimary },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  recipeCard: {
    ...shadows.card,
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: 12,
    padding: spacing.md,
  },
  recipeImage: { width: 100, height: 104, borderRadius: radius.lg },
  recipeContent: {
    flex: 1,
  },
  recipeTitle: {
    color: colors.text,
    ...typography.title,
    fontSize: 19,
  },
  recipeDetails: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  recipeDetail: {
    color: colors.body,
    backgroundColor: colors.subtle,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    fontSize: 13,
    textTransform: 'capitalize',
  },
  emptyCard: {
    alignItems: 'center', gap: spacing.md, padding: spacing.xxl,
    backgroundColor: colors.accentSurface, borderRadius: radius.xl,
    borderColor: colors.border, borderWidth: 1,
  },
  emptyIcon: { color: colors.primary, fontSize: 32 },
  emptyMessage: {
    color: colors.muted,
    ...typography.body,
    textAlign: 'center',
  },
});
