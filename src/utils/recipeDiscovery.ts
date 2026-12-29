import type { Difficulty, Recipe } from '../types/recipe';

export type DiscoveryFilters = {
  difficulty: Difficulty | null;
  maxPrepMinutes: number | null;
  maxCookMinutes: number | null;
};

export const EMPTY_DISCOVERY_FILTERS: DiscoveryFilters = {
  difficulty: null,
  maxPrepMinutes: null,
  maxCookMinutes: null,
};

export function filterDiscoveryRecipes(
  recipes: readonly Recipe[], query: string, filters: DiscoveryFilters,
): Recipe[] {
  const normalized = query.trim().toLocaleLowerCase();
  return recipes.filter(recipe => {
    const matchesSearch = !normalized || recipe.title.toLocaleLowerCase().includes(normalized) ||
      recipe.ingredients.some(ingredient => ingredient.name.toLocaleLowerCase().includes(normalized));
    return matchesSearch &&
      (filters.difficulty === null || recipe.difficulty === filters.difficulty) &&
      (filters.maxPrepMinutes === null || recipe.prepTimeMinutes <= filters.maxPrepMinutes) &&
      (filters.maxCookMinutes === null || recipe.cookTimeMinutes <= filters.maxCookMinutes);
  });
}
