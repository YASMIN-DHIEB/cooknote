import { useEffect, useMemo, useState } from 'react';
import type { JSX } from 'react';
import {
  ActivityIndicator,
  FlatList,
  type ListRenderItemInfo,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { recipeRepository } from '../repositories/recipeRepository';
import type { Recipe } from '../types/recipe';
import { RecipeImage } from '../components/atoms/RecipeImage';

type LoadStatus = 'loading' | 'success' | 'error';

export function DiscoverScreen(): JSX.Element {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [searchText, setSearchText] = useState<string>('');
  const [status, setStatus] = useState<LoadStatus>('loading');
  const [loadAttempt, setLoadAttempt] = useState<number>(0);

  useEffect(() => {
    let isActive = true;

    async function loadRecipes(): Promise<void> {
      setStatus('loading');

      try {
        const loadedRecipes = await recipeRepository.getAll();
        if (isActive) {
          setRecipes(loadedRecipes);
          setStatus('success');
        }
      } catch {
        if (isActive) {
          setStatus('error');
        }
      }
    }

    void loadRecipes();

    return () => {
      isActive = false;
    };
  }, [loadAttempt]);

  const filteredRecipes = useMemo(() => {
    const normalizedQuery = searchText.trim().toLocaleLowerCase();
    if (normalizedQuery.length === 0) {
      return recipes;
    }

    return recipes.filter((recipe) =>
      recipe.title.toLocaleLowerCase().includes(normalizedQuery),
    );
  }, [recipes, searchText]);

  function renderRecipe({ item }: ListRenderItemInfo<Recipe>): JSX.Element {
    return (
      <View style={styles.recipeCard}>
        <RecipeImage accessibilityLabel={`${item.title} photo`} imagePath={item.image} />
        <View style={styles.recipeContent}>
          <Text style={styles.recipeTitle}>{item.title}</Text>
          <View style={styles.recipeDetails}>
            <Text style={styles.recipeDetail}>{item.category}</Text>
            <Text style={styles.recipeDetail}>{item.difficulty}</Text>
            <Text style={styles.recipeDetail}>Prep {item.prepTimeMinutes} min</Text>
          </View>
        </View>
      </View>
    );
  }

  function renderEmptyList(): JSX.Element {
    const message =
      searchText.trim().length > 0
        ? 'No recipes match your search.'
        : 'There are no recipes to show yet.';

    return <Text style={styles.message}>{message}</Text>;
  }

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Discover recipes</Text>
      <Text style={styles.subtitle}>Find something delicious to make today.</Text>

      <TextInput
        accessibilityLabel="Search recipes by title"
        onChangeText={setSearchText}
        placeholder="Search recipes"
        placeholderTextColor="#778195"
        returnKeyType="search"
        style={styles.searchInput}
        value={searchText}
      />

      <View style={styles.results}>
        {status === 'loading' && (
          <View style={styles.centeredMessage}>
            <ActivityIndicator color="#2563EB" size="large" />
            <Text style={styles.message}>Loading recipes…</Text>
          </View>
        )}

        {status === 'error' && (
          <View style={styles.centeredMessage}>
            <Text style={styles.message}>We couldn’t load recipes. Please try again.</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => setLoadAttempt((attempt) => attempt + 1)}
              style={styles.retryButton}
            >
              <Text style={styles.retryButtonText}>Try again</Text>
            </Pressable>
          </View>
        )}

        {status === 'success' && (
          <FlatList
            contentContainerStyle={styles.listContent}
            data={filteredRecipes}
            keyExtractor={(recipe) => recipe.id}
            ListEmptyComponent={renderEmptyList}
            renderItem={renderRecipe}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#F8FAFD',
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 24,
  },
  heading: {
    color: '#141C30',
    fontSize: 28,
    fontWeight: '700',
  },
  subtitle: {
    color: '#697487',
    fontSize: 15,
    marginTop: 6,
  },
  searchInput: {
    backgroundColor: '#FFFFFF',
    borderColor: '#D9DFE8',
    borderRadius: 12,
    borderWidth: 1,
    color: '#141C30',
    fontSize: 16,
    marginBottom: 16,
    marginTop: 22,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  results: {
    flex: 1,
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
  centeredMessage: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  message: {
    color: '#697487',
    fontSize: 15,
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
