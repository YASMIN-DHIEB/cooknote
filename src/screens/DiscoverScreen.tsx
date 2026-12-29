import type { ThemeColors } from '../theme';
import { useTheme, useThemeStyles } from '../theme/ThemeContext';
import { useEffect, useMemo, useState } from 'react';
import type { JSX } from 'react';
import { AppState, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { RecipeCatalogueCard } from '../components/molecules/RecipeCatalogueCard';
import { AppLayout } from '../components/templates/AppLayout';
import { AppText } from '../components/atoms/AppText';
import { FeedbackState } from '../components/molecules/FeedbackState';
import { radius, spacing, touchTarget, typography } from '../theme';
import { useRecipeCatalogue, useRecipeFavorites } from '../hooks/useRecipeCatalogue';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { DailyRecipeCard } from '../components/organisms/DailyRecipeCard';
import { useAuthStore } from '../store/useAuthStore';
import { RECIPE_CATEGORIES, RECIPE_DIFFICULTIES, type Category, type Recipe } from '../types/recipe';
import { EMPTY_DISCOVERY_FILTERS, filterDiscoveryRecipes, type DiscoveryFilters } from '../utils/recipeDiscovery';

type DiscoverScreenProps = {
  onSelectRecipe?: (recipeId: string) => void;
  onSelectCategory?: (category: Category) => void;
};

const DURATION_LIMITS = [15, 30, 60] as const;
const CATEGORY_ICONS: Record<Category, string> = {
  breakfast: '🍳', lunch: '🥗', dinner: '🍲', dessert: '🍰', snack: '🥨',
};

function useLocalDay(): Date {
  const [day, setDay] = useState(() => new Date());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function refresh(): void {
      clearTimeout(timer);
      const now = new Date();
      setDay(now);
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      timer = setTimeout(refresh, midnight.getTime() - now.getTime());
    }
    refresh();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
    });
    return () => { clearTimeout(timer); subscription.remove(); };
  }, []);
  return day;
}

function FilterChoice({ label, accessibilityLabel, selected, onPress }: {
  label: string; accessibilityLabel: string; selected: boolean; onPress: () => void;
}) {
  const styles = useThemeStyles(createStyles);

  return (
    <Pressable accessibilityLabel={accessibilityLabel} accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress}
      style={[styles.choice, selected && styles.selectedChoice]}>
      <Text style={[styles.choiceText, selected && styles.selectedChoiceText]}>{label}</Text>
    </Pressable>
  );
}

export function DiscoverScreen({ onSelectRecipe, onSelectCategory }: DiscoverScreenProps): JSX.Element {
  const { colors } = useTheme();
  const styles = useThemeStyles(createStyles);

  const { recipes, status, retry } = useRecipeCatalogue();
  const { ids, toggle } = useRecipeFavorites();
  const [searchText, setSearchText] = useState('');
  const query = useDebouncedValue(searchText, 400);
  const [filters, setFilters] = useState<DiscoveryFilters>(EMPTY_DISCOVERY_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const day = useLocalDay();
  const userId = useAuthStore(state => state.currentUserId);
  const filteredRecipes = useMemo(() => filterDiscoveryRecipes(recipes, query, filters), [recipes, query, filters]);
  const hasFilters = filters.difficulty !== null || filters.maxPrepMinutes !== null || filters.maxCookMinutes !== null;
  const showDaily = !searchText.trim() && !hasFilters && recipes.length > 0;

  const header = (
    <View>
      <AppText variant="display" accessibilityRole="header">Discover recipes</AppText>
      <Text style={styles.subtitle}>Find something delicious to make today.</Text>
      <View style={styles.searchRow}>
        <View style={styles.searchField}>
          <Text accessible={false} importantForAccessibility="no" style={styles.searchIcon}>⌕</Text>
          <TextInput
            accessibilityLabel="Search recipes by title or ingredient"
            onChangeText={setSearchText}
            placeholder="Search recipes"
            placeholderTextColor={colors.muted}
            returnKeyType="search"
            style={styles.searchInput}
            value={searchText}
          />
        </View>
        <Pressable accessibilityLabel="Toggle recipe filters" accessibilityRole="button" accessibilityState={{ expanded: showFilters }}
          onPress={() => setShowFilters(value => !value)} style={styles.filterButton}>
          <Text style={styles.filterButtonText}>{showFilters ? 'Hide filters' : 'Filters'}{hasFilters ? ' •' : ''}</Text>
        </Pressable>
      </View>
      {showFilters && (
        <View style={styles.filterPanel}>
          <Text style={styles.filterLabel}>Difficulty</Text>
          <View style={styles.choices}>
            <FilterChoice label="Any" accessibilityLabel="Any difficulty" selected={filters.difficulty === null} onPress={() => setFilters(value => ({ ...value, difficulty: null }))} />
            {RECIPE_DIFFICULTIES.map(difficulty => (
              <FilterChoice key={difficulty} label={difficulty} accessibilityLabel={`Difficulty ${difficulty}`} selected={filters.difficulty === difficulty}
                onPress={() => setFilters(value => ({ ...value, difficulty }))} />
            ))}
          </View>
          {(['maxPrepMinutes', 'maxCookMinutes'] as const).map(field => (
            <View key={field}>
              <Text style={styles.filterLabel}>{field === 'maxPrepMinutes' ? 'Maximum preparation time' : 'Maximum cooking time'}</Text>
              <View style={styles.choices}>
                <FilterChoice label="Any" accessibilityLabel={field === 'maxPrepMinutes' ? 'Any preparation time' : 'Any cooking time'} selected={filters[field] === null} onPress={() => setFilters(value => ({ ...value, [field]: null }))} />
                {DURATION_LIMITS.map(minutes => (
                  <FilterChoice key={minutes} label={`${minutes} min`} accessibilityLabel={`${field === 'maxPrepMinutes' ? 'Maximum preparation' : 'Maximum cooking'} time ${minutes} minutes`} selected={filters[field] === minutes}
                    onPress={() => setFilters(value => ({ ...value, [field]: minutes }))} />
                ))}
              </View>
            </View>
          ))}
          <Pressable accessibilityRole="button" onPress={() => setFilters(EMPTY_DISCOVERY_FILTERS)} style={styles.clearButton}>
            <Text style={styles.filterButtonText}>Clear filters</Text>
          </Pressable>
        </View>
      )}
      {onSelectCategory && (
        <View style={styles.categories}>
          <Text accessibilityRole="header" style={styles.sectionHeading}>Browse by category</Text>
          <FlatList<Category>
            data={RECIPE_CATEGORIES}
            numColumns={2}
            scrollEnabled={false}
            initialNumToRender={RECIPE_CATEGORIES.length}
            keyExtractor={category => category}
            columnWrapperStyle={styles.categoryRow}
            renderItem={({ item: category }) => (
              <Pressable accessibilityRole="button" accessibilityLabel={`Browse ${category} recipes`}
                onPress={() => onSelectCategory(category)} style={styles.categoryButton}>
                <View style={styles.categoryIcon}>
                  <Text accessible={false} importantForAccessibility="no" style={styles.iconText}>{CATEGORY_ICONS[category]}</Text>
                </View>
                <Text style={styles.categoryText}>{category}</Text>
              </Pressable>
            )}
          />
        </View>
      )}
      {status === 'success' && showDaily && (
        <DailyRecipeCard recipes={recipes} day={day} userId={userId}
          {...(onSelectRecipe ? { onSelect: onSelectRecipe } : {})} />
      )}
      <Text accessibilityRole="header" style={styles.sectionHeading}>Recipes</Text>
    </View>
  );

  return (
    <AppLayout edges={['left', 'right']} style={styles.container}>
      <FlatList<Recipe>
        contentContainerStyle={styles.listContent}
        data={status === 'success' ? filteredRecipes : []}
        extraData={ids}
        keyExtractor={recipe => recipe.id}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={header}
        ListEmptyComponent={status === 'loading' ? <FeedbackState loading message="Loading recipes…" />
          : status === 'error' ? <FeedbackState message="We couldn’t load recipes. Please try again." actionLabel="Try again" onAction={retry} />
          : <FeedbackState message={query.trim() || hasFilters ? 'No recipes match your search or filters.' : 'There are no recipes to show yet.'} />}
        renderItem={({ item }) => (
          <RecipeCatalogueCard recipe={item} isFavorite={ids.includes(item.id)}
            {...(onSelectRecipe ? { onSelect: onSelectRecipe } : {})} onToggleFavorite={toggle} />
        )}
      />
    </AppLayout>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  container: { paddingHorizontal: spacing.xl, paddingTop: spacing.xxl },
  subtitle: { ...typography.body, color: colors.muted, marginTop: spacing.xs },
  categories: { marginTop: spacing.lg },
  sectionHeading: { ...typography.title, color: colors.text, marginBottom: spacing.md, marginTop: spacing.lg },
  categoryRow: { justifyContent: 'space-between', marginBottom: spacing.sm },
  categoryButton: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1,
    borderRadius: radius.lg, width: '48%', minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm },
  categoryIcon: { width: 38, height: 38, borderRadius: radius.pill, backgroundColor: colors.accentSurface, alignItems: 'center', justifyContent: 'center' },
  iconText: { fontSize: 21 },
  categoryText: { ...typography.label, color: colors.text, textTransform: 'capitalize', flexShrink: 1 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xl },
  searchField: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.pill, borderWidth: 1, paddingHorizontal: spacing.md },
  searchIcon: { color: colors.primary, fontSize: 26 },
  searchInput: { flex: 1, minHeight: touchTarget, color: colors.text, fontSize: 16, paddingHorizontal: spacing.sm },
  listContent: { paddingBottom: 24 },
  filterButton: { minHeight: touchTarget, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.pill, backgroundColor: colors.subtle },
  filterButtonText: { color: colors.primary, fontWeight: '600' },
  filterPanel: { backgroundColor: colors.surface, borderRadius: 12, gap: 8, marginBottom: 12, padding: 12 },
  filterLabel: { color: colors.body, fontSize: 14, fontWeight: '600', marginBottom: 4 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  choice: { backgroundColor: colors.subtle, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  selectedChoice: { backgroundColor: colors.primary },
  choiceText: { color: colors.body, textTransform: 'capitalize' },
  selectedChoiceText: { color: colors.onPrimary },
  clearButton: { alignSelf: 'flex-start', paddingVertical: 6 },
});
