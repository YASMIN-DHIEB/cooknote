import type { ThemeColors } from '../../theme';
import { useThemeStyles } from '../../theme/ThemeContext';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { RecipeImage } from '../atoms/RecipeImage';
import type { Recipe } from '../../types/recipe';
import { radius, spacing, touchTarget } from '../../theme';

type Props = {
  recipe: Recipe;
  isFavorite: boolean;
  onSelect?: (id: string) => void;
  onToggleFavorite: (id: string) => void;
};

export function RecipeCatalogueCard({ recipe, isFavorite, onSelect, onToggleFavorite }: Props) {
  const styles = useThemeStyles(createStyles);

  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        disabled={!onSelect}
        onPress={() => onSelect?.(recipe.id)}
        style={styles.main}>
        <RecipeImage accessibilityLabel={`${recipe.title} photo`} imagePath={recipe.image} />
        <View style={styles.content}>
          <Text style={styles.title}>{recipe.title}</Text>
          <View style={styles.details}>
            <Text style={styles.detail}>{recipe.category}</Text>
            <Text style={styles.detail}>{recipe.difficulty}</Text>
            <Text style={styles.detail}>Prep {recipe.prepTimeMinutes} min</Text>
          </View>
        </View>
      </Pressable>
      <Pressable
        accessibilityLabel={`${isFavorite ? 'Remove' : 'Add'} ${recipe.title} ${isFavorite ? 'from' : 'to'} favorites`}
        accessibilityRole="button"
        accessibilityState={{ selected: isFavorite }}
        onPress={() => onToggleFavorite(recipe.id)}
        style={styles.favorite}>
        <Text style={styles.favoriteText}>{isFavorite ? '★ Favorite' : '☆ Favorite'}</Text>
      </Pressable>
    </View>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  card: {
    backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg,
    borderWidth: 1, marginBottom: spacing.md, padding: spacing.lg,
  },
  main: { alignItems: 'center', flexDirection: 'row', gap: 12 },
  content: { flex: 1 },
  title: { color: colors.text, fontSize: 17, fontWeight: '600' },
  details: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 10 },
  detail: { color: colors.muted, fontSize: 13, textTransform: 'capitalize' },
  favorite: { alignSelf: 'flex-start', minHeight: touchTarget, justifyContent: 'center', paddingRight: spacing.md },
  favoriteText: { color: colors.primary, fontSize: 14, fontWeight: '600' },
});
