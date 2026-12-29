import type { JSX } from 'react';
import { FlatList, StyleSheet } from 'react-native';
import { AppLayout } from '../components/templates/AppLayout';
import { AppText } from '../components/atoms/AppText';
import { FeedbackState } from '../components/molecules/FeedbackState';
import { spacing, typography } from '../theme';
import { RecipeCatalogueCard } from '../components/molecules/RecipeCatalogueCard';
import { useRecipeCatalogue, useRecipeFavorites } from '../hooks/useRecipeCatalogue';
import type { Category, Recipe } from '../types/recipe';

type CategoryScreenProps = {
  category: Category;
  onSelectRecipe?: (recipeId: string) => void;
};

export function CategoryScreen({ category, onSelectRecipe }: CategoryScreenProps): JSX.Element {
  const { recipes, status, retry } = useRecipeCatalogue(category);
  const { ids, toggle } = useRecipeFavorites();
  return (
    <AppLayout style={styles.container}>
      <AppText variant="title" accessibilityRole="header" style={styles.heading}>{category} recipes</AppText>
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

const styles = StyleSheet.create({
  container: { paddingHorizontal: spacing.xl, paddingTop: spacing.lg },
  heading: { ...typography.title, marginBottom: spacing.lg, textTransform: 'capitalize' },
  listContent: { paddingBottom: 24 },
});
