import type { JSX } from 'react';
import {
  SectionList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { SectionListData } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Recipe } from '../types/recipe';
import { RecipeImage } from '../components/atoms/RecipeImage';

type MyRecipesScreenProps = {
  favoriteRecipes: Recipe[];
  createdRecipes: Recipe[];
};

type RecipeSection = SectionListData<Recipe> & {
  title: string;
  emptyMessage: string;
};

export function MyRecipesScreen({
  favoriteRecipes,
  createdRecipes,
}: MyRecipesScreenProps): JSX.Element {
  const sections: RecipeSection[] = [
    {
      title: 'Favorite Recipes',
      data: favoriteRecipes,
      emptyMessage: 'You have not saved any favorite recipes yet.',
    },
    {
      title: 'My Created Recipes',
      data: createdRecipes,
      emptyMessage: 'You have not created any recipes yet.',
    },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <SectionList<Recipe, RecipeSection>
        contentContainerStyle={styles.listContent}
        keyExtractor={(recipe) => recipe.id}
        renderItem={({ item }) => (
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
        )}
        renderSectionFooter={({ section }) =>
          section.data.length === 0 ? (
            <Text style={styles.emptyMessage}>{section.emptyMessage}</Text>
          ) : null
        }
        renderSectionHeader={({ section }) => (
          <Text style={styles.sectionTitle}>{section.title}</Text>
        )}
        sections={sections}
        stickySectionHeadersEnabled={false}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#F8FAFD',
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  sectionTitle: {
    backgroundColor: '#F8FAFD',
    color: '#141C30',
    fontSize: 22,
    fontWeight: '700',
    paddingBottom: 12,
    paddingTop: 20,
  },
  recipeCard: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#E4E8EF',
    borderRadius: 14,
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
  emptyMessage: {
    color: '#697487',
    fontSize: 15,
    paddingBottom: 18,
  },
});
