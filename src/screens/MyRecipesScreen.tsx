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
import { radius, spacing } from '../theme';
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
            <RecipeImage accessibilityLabel={`${item.title} photo`} imagePath={item.image} />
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
        ListEmptyComponent={segment === 'favorites' && catalogueNotice ? undefined : <Text style={styles.emptyMessage}>{emptyMessage}</Text>}
      />
    </AppLayout>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  header: { paddingHorizontal: 20, paddingTop: spacing.lg, paddingBottom: spacing.md, gap: spacing.md },
  createButton: { backgroundColor: colors.primary, borderRadius: radius.sm, padding: 14 },
  createButtonText: { color: colors.onPrimary, fontWeight: '600', textAlign: 'center' },
  segments: { flexDirection: 'row', gap: spacing.sm },
  segment: {
    flex: 1, minHeight: 48, justifyContent: 'center', alignItems: 'center',
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm,
    backgroundColor: colors.surface, padding: spacing.sm,
  },
  selectedSegment: { backgroundColor: colors.primary, borderColor: colors.primary },
  segmentText: { color: colors.text, fontWeight: '600', textAlign: 'center' },
  selectedSegmentText: { color: colors.onPrimary },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  recipeCard: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
    padding: 16,
  },
  recipeContent: {
    flex: 1,
  },
  recipeTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '600',
  },
  recipeDetails: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 10,
  },
  recipeDetail: {
    color: colors.muted,
    fontSize: 13,
    textTransform: 'capitalize',
  },
  emptyMessage: {
    color: colors.muted,
    fontSize: 15,
    paddingBottom: 18,
  },
});
