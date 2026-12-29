import type { ThemeColors } from '../../theme';
import { useThemeStyles } from '../../theme/ThemeContext';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { RecipeImage } from '../atoms/RecipeImage';
import type { Recipe } from '../../types/recipe';
import { radius, shadows, spacing, touchTarget, typography } from '../../theme';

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
        <RecipeImage accessibilityLabel={`${recipe.title} photo`} imagePath={recipe.image} style={styles.image} />
        <View style={styles.content}>
          <Text style={styles.title}>{recipe.title}</Text>
          <View style={styles.details}>
            <Text style={styles.detail}>{recipe.category}</Text>
            <Text style={styles.detail}>{recipe.difficulty}</Text>
          </View>
          <Text style={styles.time}>Prep {recipe.prepTimeMinutes} min</Text>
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
    ...shadows.card,
    backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg,
    borderWidth: 1, marginBottom: spacing.md, padding: spacing.md,
  },
  main: { alignItems: 'center', flexDirection: 'row', gap: spacing.md },
  image: { width: 100, height: 104, borderRadius: radius.lg },
  content: { flex: 1, gap: spacing.xs },
  title: { ...typography.title, fontSize: 19, color: colors.text },
  details: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  detail: {
    color: colors.body, backgroundColor: colors.subtle, borderRadius: radius.pill,
    fontSize: 13, textTransform: 'capitalize', paddingHorizontal: spacing.sm, paddingVertical: 3,
  },
  time: { color: colors.muted, ...typography.caption },
  favorite: { alignSelf: 'flex-end', minHeight: touchTarget, justifyContent: 'center', paddingHorizontal: spacing.md },
  favoriteText: { color: colors.primary, fontSize: 14, fontWeight: '600' },
});
