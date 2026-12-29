import type { JSX } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { AppLayout } from '../components/templates/AppLayout';
import { AppText } from '../components/atoms/AppText';
import { FeedbackState } from '../components/molecules/FeedbackState';
import { radius, spacing, typography, type ThemeColors } from '../theme';
import { useThemeStyles } from '../theme/ThemeContext';
import { RecipeCatalogueCard } from '../components/molecules/RecipeCatalogueCard';
import { useRecipeCatalogue, useRecipeFavorites } from '../hooks/useRecipeCatalogue';
import type { Category, Recipe } from '../types/recipe';

type CategoryScreenProps = {
  category: Category;
  onSelectRecipe?: (recipeId: string) => void;
};

export function CategoryScreen({ category, onSelectRecipe }: CategoryScreenProps): JSX.Element {
  const styles = useThemeStyles(createStyles);
  const { recipes, status, retry } = useRecipeCatalogue(category);
  const { ids, toggle } = useRecipeFavorites();
  return (
    <AppLayout style={styles.container}>
      <View style={styles.header}>
        <AppText variant="caption" style={styles.eyebrow}>Recipe collection</AppText>
        <AppText variant="display" accessibilityRole="header" style={styles.heading}>{category} recipes</AppText>
        {status === 'success' && <AppText variant="caption">{recipes.length} recipes</AppText>}
      </View>
      {status === 'loading' && <FeedbackState loading message="Loading recipes…" />}
      {status === 'error' && (
          <FeedbackState message="We couldn’t load these recipes. Please try again." actionLabel="Try again" actionAccessibilityLabel="Retry loading category recipes" onAction={retry} />
      )}
      {status === 'success' && (
        <FlatList<Recipe>
          contentContainerStyle={styles.listContent}
          data={recipes}
          extraData={ids}
          keyExtractor={recipe => recipe.id}
          ListEmptyComponent={<FeedbackState message="There are no recipes in this category yet." />}
          renderItem={({ item }) => (
            <RecipeCatalogueCard recipe={item} isFavorite={ids.includes(item.id)}
              {...(onSelectRecipe ? { onSelect: onSelectRecipe } : {})} onToggleFavorite={toggle} />
          )}
        />
      )}
    </AppLayout>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  container: { paddingHorizontal: spacing.xl, paddingTop: spacing.lg },
  header: { backgroundColor: colors.accentSurface, borderRadius: radius.xl, borderWidth: 1,
    borderColor: colors.border, padding: spacing.lg, gap: spacing.xs, marginBottom: spacing.lg },
  eyebrow: { ...typography.label, color: colors.primary },
  heading: { textTransform: 'capitalize' },
  listContent: { paddingBottom: spacing.xxl },
});
