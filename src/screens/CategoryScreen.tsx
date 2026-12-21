import { useEffect, useState } from 'react';
import type { JSX } from 'react';
import {
  ActivityIndicator,
  FlatList,
  type ListRenderItemInfo,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { recipeRepository } from '../repositories/recipeRepository';
import type { Category, Recipe } from '../types/recipe';
import { RecipeImage } from '../components/atoms/RecipeImage';

type CategoryScreenProps = {
  category: Category;
};

type CategoryState =
  | { status: 'loading'; category: Category }
  | { status: 'empty'; category: Category }
  | { status: 'success'; category: Category; recipes: Recipe[] }
  | { status: 'error'; category: Category };

export function CategoryScreen({ category }: CategoryScreenProps): JSX.Element {
  const [categoryState, setCategoryState] = useState<CategoryState>({
    status: 'loading',
    category,
  });
  const [retryAttempt, setRetryAttempt] = useState<number>(0);

  useEffect(() => {
    let isActive = true;
    setCategoryState({ status: 'loading', category });

    async function loadCategoryRecipes(): Promise<void> {
      try {
        const recipes = await recipeRepository.getByCategory(category);
        if (isActive) {
          setCategoryState(
            recipes.length === 0
              ? { status: 'empty', category }
              : { status: 'success', category, recipes },
          );
        }
      } catch {
        if (isActive) {
          setCategoryState({ status: 'error', category });
        }
      }
    }

    void loadCategoryRecipes();

    return () => {
      isActive = false;
    };
  }, [category, retryAttempt]);

  const stateIsForCurrentCategory = categoryState.category === category;
  const isLoading = !stateIsForCurrentCategory || categoryState.status === 'loading';

  function renderRecipe({ item }: ListRenderItemInfo<Recipe>): JSX.Element {
    return (
      <View style={styles.recipeCard}>
        <RecipeImage accessibilityLabel={`${item.title} photo`} imagePath={item.image} />
        <View style={styles.recipeContent}>
          <Text style={styles.recipeTitle}>{item.title}</Text>
          <View style={styles.recipeDetails}>
            <Text style={styles.recipeDetail}>{item.difficulty}</Text>
            <Text style={styles.recipeDetail}>Prep {item.prepTimeMinutes} min</Text>
          </View>
        </View>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.heading}>{category} recipes</Text>

      {isLoading && (
        <View style={styles.centeredState}>
          <ActivityIndicator color="#2563EB" size="large" />
          <Text style={styles.stateMessage}>Loading recipes…</Text>
        </View>
      )}

      {stateIsForCurrentCategory && categoryState.status === 'empty' && (
        <View style={styles.centeredState}>
          <Text style={styles.stateMessage}>There are no recipes in this category yet.</Text>
        </View>
      )}

      {stateIsForCurrentCategory && categoryState.status === 'error' && (
        <View style={styles.centeredState}>
          <Text style={styles.stateMessage}>We couldn’t load these recipes. Please try again.</Text>
          <Pressable
            accessibilityLabel="Retry loading category recipes"
            accessibilityRole="button"
            onPress={() => setRetryAttempt((attempt) => attempt + 1)}
            style={styles.retryButton}
          >
            <Text style={styles.retryButtonText}>Try again</Text>
          </Pressable>
        </View>
      )}

      {stateIsForCurrentCategory && categoryState.status === 'success' && (
        <FlatList
          contentContainerStyle={styles.listContent}
          data={categoryState.recipes}
          keyExtractor={(recipe) => recipe.id}
          renderItem={renderRecipe}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#F8FAFD',
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  heading: {
    color: '#141C30',
    fontSize: 26,
    fontWeight: '700',
    marginBottom: 18,
  },
  listContent: {
    paddingBottom: 24,
  },
  recipeCard: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#E4E8EF',
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 12,
    flexDirection: 'row',
    gap: 12,
    padding: 16,
  },
  recipeContent: {
    flex: 1,
  },
  recipeTitle: {
    color: '#141C30',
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
    color: '#697487',
    fontSize: 13,
    textTransform: 'capitalize',
  },
  centeredState: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  stateMessage: {
    color: '#697487',
    fontSize: 16,
    marginTop: 12,
    textAlign: 'center',
  },
  retryButton: {
    backgroundColor: '#2563EB',
    borderRadius: 10,
    marginTop: 16,
    paddingHorizontal: 18,
    paddingVertical: 11,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
});
