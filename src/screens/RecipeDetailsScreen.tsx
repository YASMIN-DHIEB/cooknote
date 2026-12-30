import { radius, shadows, spacing, touchTarget, typography, type ThemeColors } from '../theme';
import { useTheme, useThemeStyles } from '../theme/ThemeContext';
import { useState } from 'react';
import type { JSX } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AppLayout } from '../components/templates/AppLayout';
import { useRecipeCatalogue } from '../hooks/useRecipeCatalogue';
import type { Recipe } from '../types/recipe';
import { RecipeImage } from '../components/atoms/RecipeImage';
import { useAuthStore } from '../store/useAuthStore';
import { selectShoppingItems, useShoppingStore } from '../store/useShoppingStore';
import { persistenceErrorMessage, runPersistedAction } from '../store/runPersistedAction';
import { scaleQuantity } from '../utils/scaleQuantity';

type RecipeDetailsScreenProps = {
  recipeId: string;
  recipe?: Recipe;
  onEdit?: () => void;
  onDelete?: () => void;
  onToggleFavorite?: () => void;
  isFavorite?: boolean;
  showShoppingAction?: boolean;
};

const SERVING_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

function RecipeIngredients({ recipe }: { recipe: Recipe }): JSX.Element {
  const styles = useThemeStyles(createStyles);

  const [servings, setServings] = useState(() =>
    Number.isInteger(recipe.servings) && recipe.servings > 0 ? Math.min(recipe.servings, 8) : 1,
  );
  return (
    <View style={styles.ingredientPanel}>
      <Text style={styles.servingsLabel} accessibilityLiveRegion="polite">People: {servings}</Text>
      <View style={styles.servingsOptions}>
        {SERVING_OPTIONS.map(count => (
          <Pressable
            key={count}
            accessibilityRole="button"
            accessibilityLabel={`${count} ${count === 1 ? 'person' : 'people'}`}
            accessibilityState={{ selected: count === servings }}
            onPress={() => setServings(count)}
            style={[styles.servingOption, count === servings && styles.selectedServingOption]}>
            <Text style={[styles.servingText, count === servings && styles.selectedServingText]}>{count}</Text>
          </Pressable>
        ))}
      </View>
      {recipe.ingredients.map((ingredient, index) => {
        const quantity = scaleQuantity(ingredient.quantity, servings, recipe.servings);
        return (
          <Text key={`${ingredient.name}-${index}`} style={styles.listItem}>
            {quantity ?? '—'} {ingredient.unit} {ingredient.name}
          </Text>
        );
      })}
    </View>
  );
}

function addIngredientsToShoppingList(recipe: Recipe): void {
  const userId = useAuthStore.getState().currentUserId;
  if (!userId) {
    Alert.alert('Sign in required', 'Sign in to add ingredients to your shopping list.');
    return;
  }
  if (recipe.ingredients.length === 0) {
    Alert.alert('No ingredients', 'This recipe has no ingredients to add.');
    return;
  }

  function add(): void {
    if (useAuthStore.getState().currentUserId !== userId) {
      Alert.alert('Account changed', 'Please try again from your current account.');
      return;
    }
    try {
      runPersistedAction(useShoppingStore, () => useShoppingStore.getState().addRecipeIngredients(
        { id: recipe.id, title: recipe.title }, recipe.ingredients,
      ));
      Alert.alert('Ingredients added', 'The recipe ingredients are in your shopping list.');
    } catch (error) {
      Alert.alert('Could not update shopping list', persistenceErrorMessage(error));
    }
  }

  const items = selectShoppingItems(userId)(useShoppingStore.getState());
  if (items.some(item => item.recipeId === recipe.id)) {
    Alert.alert(
      'Recipe already in shopping list',
      'Replacing its ingredients will reset any edits and checked items for this recipe.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Replace', onPress: add },
      ],
    );
    return;
  }
  add();
}

export function RecipeDetailsScreen({
  recipeId, recipe, onEdit, onDelete, onToggleFavorite, isFavorite = false, showShoppingAction = true,
}: RecipeDetailsScreenProps): JSX.Element {
  const { colors } = useTheme();
  const styles = useThemeStyles(createStyles);

  const { recipes, status, retry } = useRecipeCatalogue(undefined, recipe === undefined);
  const currentRecipe = recipe ?? (status === 'success' ? recipes.find(item => item.id === recipeId) : undefined);
  const isLoading = recipe === undefined && status === 'loading';
  const hasError = recipe === undefined && status === 'error';
  const isMissing = recipe === undefined && status === 'success' && !currentRecipe;

  return (
    <AppLayout edges={['left', 'right']} style={styles.container} scroll={currentRecipe !== undefined} contentContainerStyle={styles.content}>
      {isLoading && (
        <View style={styles.centeredState}>
          <ActivityIndicator color={colors.primary} size="large" />
          <Text style={styles.stateMessage}>Loading recipe…</Text>
        </View>
      )}

      {(hasError || isMissing) && (
        <View style={styles.centeredState}>
          <Text style={styles.stateMessage}>{isMissing ? 'This recipe could not be found.' : 'We couldn’t load this recipe. Please try again.'}</Text>
          {hasError && (
            <Pressable accessibilityLabel="Retry loading recipe details" accessibilityRole="button"
              onPress={retry} style={styles.retryButton}>
              <Text style={styles.retryButtonText}>Try again</Text>
            </Pressable>
          )}
        </View>
      )}

      {currentRecipe !== undefined && (
        <>
          <RecipeImage
            accessibilityLabel={`${currentRecipe.title} photo`}
            imagePath={currentRecipe.image}
            style={styles.recipeImage}
            variant="hero"
          />
          <View style={styles.summary}>
          <Text accessibilityRole="header" style={styles.title}>{currentRecipe.title}</Text>

          {(onEdit || onDelete || onToggleFavorite) && (
            <View style={styles.actions}>
              {onToggleFavorite && (
                <Pressable accessibilityRole="button" onPress={onToggleFavorite} style={styles.actionButton}>
                  <Text style={styles.actionText}>{isFavorite ? 'Remove from favorites' : 'Add to favorites'}</Text>
                </Pressable>
              )}
              {onEdit && (
                <Pressable accessibilityRole="button" onPress={onEdit} style={styles.actionButton}>
                  <Text style={styles.actionText}>Edit recipe</Text>
                </Pressable>
              )}
              {onDelete && (
                <Pressable accessibilityRole="button" onPress={onDelete} style={styles.actionButton}>
                  <Text style={styles.actionText}>Delete recipe</Text>
                </Pressable>
              )}
            </View>
          )}

          <View style={styles.metadata}>
            <Text style={styles.metadataText}>{currentRecipe.category}</Text>
            <Text style={styles.metadataText}>{currentRecipe.difficulty}</Text>
            <Text style={styles.metadataText}>Prep {currentRecipe.prepTimeMinutes} min</Text>
            <Text style={styles.metadataText}>Cook {currentRecipe.cookTimeMinutes} min</Text>
          </View>

          <Text style={styles.description}>{currentRecipe.description}</Text>
          </View>

          <Text style={styles.sectionTitle}>Ingredients</Text>
          {showShoppingAction && (
            <Pressable
              accessibilityRole="button"
              onPress={() => addIngredientsToShoppingList(currentRecipe)}
              style={styles.shoppingButton}>
              <Text style={styles.retryButtonText}>Add ingredients to shopping list</Text>
            </Pressable>
          )}
          <RecipeIngredients key={`${currentRecipe.id}-${currentRecipe.servings}`} recipe={currentRecipe} />

          <Text style={styles.sectionTitle}>Preparation</Text>
          {currentRecipe.instructions.map((step, index) => (
            <View key={`${index + 1}-${step}`} style={styles.stepRow}>
              <Text style={styles.stepNumber}>{index + 1}.</Text>
              <Text style={styles.stepText}>{step}</Text>
            </View>
          ))}
        </>
      )}
    </AppLayout>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  ingredientPanel: {
    backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1,
    borderRadius: radius.lg, padding: spacing.lg,
  },
  servingsLabel: { ...typography.label, color: colors.body, marginBottom: spacing.sm },
  servingsOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg },
  servingOption: {
    minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center',
    borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.subtle,
  },
  selectedServingOption: { backgroundColor: colors.primary, borderColor: colors.primary },
  servingText: { color: colors.body, fontSize: 16, fontWeight: '600' },
  selectedServingText: { color: colors.onPrimary },
  shoppingButton: {
    alignSelf: 'stretch', backgroundColor: colors.primary, borderRadius: radius.pill,
    minHeight: touchTarget, alignItems: 'center', justifyContent: 'center',
    marginBottom: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm,
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
  actionButton: {
    backgroundColor: colors.subtle, borderRadius: radius.pill, minHeight: touchTarget,
    justifyContent: 'center', paddingHorizontal: spacing.md,
  },
  actionText: { ...typography.label, color: colors.body },
  container: {
    backgroundColor: colors.background,
    flex: 1,
  },
  content: {
    padding: spacing.xl,
    paddingBottom: spacing.xxxl,
  },
  summary: {
    ...shadows.card, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1,
    borderRadius: radius.xl, marginTop: -spacing.lg, padding: spacing.lg,
  },
  title: {
    color: colors.text,
    ...typography.heading,
  },
  recipeImage: {
    borderRadius: radius.xl,
    height: 260,
    width: '100%',
  },
  metadata: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  metadataText: {
    color: colors.body,
    backgroundColor: colors.subtle,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    fontSize: 14,
    textTransform: 'capitalize',
  },
  description: {
    color: colors.body,
    fontSize: 16,
    lineHeight: 24,
    marginTop: spacing.lg,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
    marginBottom: spacing.md,
    marginTop: spacing.xxl,
  },
  listItem: {
    color: colors.body,
    fontSize: 15,
    lineHeight: 23,
    marginBottom: 8,
  },
  stepRow: {
    flexDirection: 'row', alignItems: 'flex-start',
    backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1,
    borderRadius: radius.lg, padding: spacing.md, gap: spacing.md, marginBottom: spacing.sm,
  },
  stepNumber: {
    color: colors.onPrimary, backgroundColor: colors.primary,
    borderRadius: radius.pill, minWidth: 32, minHeight: 32, textAlign: 'center', textAlignVertical: 'center',
    fontSize: 15,
    fontWeight: '700',
  },
  stepText: {
    color: colors.body,
    flex: 1,
    fontSize: 15,
    lineHeight: 23,
  },
  centeredState: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  stateMessage: {
    color: colors.muted,
    fontSize: 16,
    marginTop: 12,
    textAlign: 'center',
  },
  retryButton: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    marginTop: 16,
    paddingHorizontal: 18,
    paddingVertical: 11,
  },
  retryButtonText: {
    color: colors.onPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
});
