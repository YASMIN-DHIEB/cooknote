import { useEffect, useState } from 'react';
import type { JSX } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { recipeRepository } from '../repositories/recipeRepository';
import { RecipeNotFoundError } from '../repositories/RecipeNotFoundError';
import type { Recipe } from '../types/recipe';
import { RecipeImage } from '../components/atoms/RecipeImage';

type RecipeDetailsScreenProps = {
  recipeId: string;
};

type DetailsState =
  | { status: 'loading'; recipeId: string }
  | { status: 'error'; recipeId: string; message: string }
  | { status: 'success'; recipeId: string; recipe: Recipe };

export function RecipeDetailsScreen({ recipeId }: RecipeDetailsScreenProps): JSX.Element {
  const [detailsState, setDetailsState] = useState<DetailsState>({ status: 'loading', recipeId });
  const [retryAttempt, setRetryAttempt] = useState<number>(0);

  useEffect(() => {
    let isActive = true;
    setDetailsState({ status: 'loading', recipeId });

    async function loadRecipe(): Promise<void> {
      try {
        const recipe = await recipeRepository.getById(recipeId);
        if (isActive) {
          setDetailsState({ status: 'success', recipeId, recipe });
        }
      } catch (error: unknown) {
        if (isActive) {
          const message =
            error instanceof RecipeNotFoundError
              ? 'This recipe could not be found.'
              : 'We couldn’t load this recipe. Please try again.';
          setDetailsState({ status: 'error', recipeId, message });
        }
      }
    }

    void loadRecipe();

    return () => {
      isActive = false;
    };
  }, [recipeId, retryAttempt]);

  const currentRecipe =
    detailsState.status === 'success' && detailsState.recipeId === recipeId
      ? detailsState.recipe
      : undefined;
  const isLoading = detailsState.recipeId !== recipeId || detailsState.status === 'loading';

  return (
    <SafeAreaView style={styles.container}>
      {isLoading && (
        <View style={styles.centeredState}>
          <ActivityIndicator color="#2563EB" size="large" />
          <Text style={styles.stateMessage}>Loading recipe…</Text>
        </View>
      )}

      {detailsState.status === 'error' && detailsState.recipeId === recipeId && (
        <View style={styles.centeredState}>
          <Text style={styles.stateMessage}>{detailsState.message}</Text>
          <Pressable
            accessibilityLabel="Retry loading recipe details"
            accessibilityRole="button"
            onPress={() => setRetryAttempt((attempt) => attempt + 1)}
            style={styles.retryButton}
          >
            <Text style={styles.retryButtonText}>Try again</Text>
          </Pressable>
        </View>
      )}

      {currentRecipe !== undefined && (
        <ScrollView contentContainerStyle={styles.content}>
          <RecipeImage
            accessibilityLabel={`${currentRecipe.title} photo`}
            imagePath={currentRecipe.image}
            style={styles.recipeImage}
          />
          <Text style={styles.title}>{currentRecipe.title}</Text>

          <View style={styles.metadata}>
            <Text style={styles.metadataText}>{currentRecipe.category}</Text>
            <Text style={styles.metadataText}>{currentRecipe.difficulty}</Text>
            <Text style={styles.metadataText}>Prep {currentRecipe.prepTimeMinutes} min</Text>
            <Text style={styles.metadataText}>Cook {currentRecipe.cookTimeMinutes} min</Text>
          </View>

          <Text style={styles.description}>{currentRecipe.description}</Text>

          <Text style={styles.sectionTitle}>Ingredients</Text>
          {currentRecipe.ingredients.map((ingredient, index) => (
            <Text key={`${ingredient.name}-${index}`} style={styles.listItem}>
              {ingredient.quantity} {ingredient.unit} {ingredient.name}
            </Text>
          ))}

          <Text style={styles.sectionTitle}>Preparation</Text>
          {currentRecipe.instructions.map((step, index) => (
            <View key={`${index + 1}-${step}`} style={styles.stepRow}>
              <Text style={styles.stepNumber}>{index + 1}.</Text>
              <Text style={styles.stepText}>{step}</Text>
            </View>
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#F8FAFD',
    flex: 1,
  },
  content: {
    padding: 20,
    paddingBottom: 32,
  },
  title: {
    color: '#141C30',
    fontSize: 28,
    fontWeight: '700',
  },
  recipeImage: {
    borderRadius: 16,
    height: 230,
    marginBottom: 18,
    width: '100%',
  },
  metadata: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 12,
  },
  metadataText: {
    color: '#697487',
    fontSize: 14,
    textTransform: 'capitalize',
  },
  description: {
    color: '#354052',
    fontSize: 16,
    lineHeight: 24,
    marginTop: 22,
  },
  sectionTitle: {
    color: '#141C30',
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 10,
    marginTop: 26,
  },
  listItem: {
    color: '#354052',
    fontSize: 15,
    lineHeight: 23,
    marginBottom: 8,
  },
  stepRow: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  stepNumber: {
    color: '#2563EB',
    fontSize: 15,
    fontWeight: '700',
    marginRight: 8,
  },
  stepText: {
    color: '#354052',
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
