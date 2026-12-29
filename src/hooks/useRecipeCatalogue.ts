import { useCallback, useEffect, useMemo } from 'react';
import { Alert } from 'react-native';
import { useAuthStore } from '../store/useAuthStore';
import { persistenceErrorMessage, PersistedActionError } from '../store/runPersistedAction';
import { selectUserRecipes, selectVisibleRecipe, useRecipesStore } from '../store/useRecipesStore';
import { selectFavoriteRecipeIds, useFavoritesStore } from '../store/useFavoritesStore';
import type { Category, Recipe } from '../types/recipe';

/** Load once for all consumers; retry only when requested after an error. */
export function useRecipeCatalogue(category?: Category, enabled = true) {
  const userId = useAuthStore(state => state.currentUserId);
  const userRecipes = useRecipesStore(selectUserRecipes(userId));
  const catalogue = useRecipesStore(state => state.catalogue);
  const status = useRecipesStore(state => state.catalogueStatus);
  const load = useRecipesStore(state => state.loadCatalogue);

  useEffect(() => {
    if (enabled && status === 'idle') void load();
  }, [enabled, status, load]);

  const recipes = useMemo(() => {
    const visible = [...catalogue, ...userRecipes];
    return category === undefined ? visible : visible.filter(recipe => recipe.category === category);
  }, [catalogue, userRecipes, category]);
  const retry = useCallback(() => { void load(); }, [load]);
  return { recipes, status: status === 'idle' ? 'loading' as const : status, retry };
}

/** Resolve only recipes visible to the current account. */
export function useVisibleRecipe(id: string | undefined): Recipe | undefined {
  const userId = useAuthStore(state => state.currentUserId);
  useRecipeCatalogue();
  return useRecipesStore(selectVisibleRecipe(userId, id));
}

export function useRecipeFavorites() {
  const userId = useAuthStore(state => state.currentUserId);
  const ids = useFavoritesStore(selectFavoriteRecipeIds(userId));
  const toggle = useCallback((id: string) => {
    try {
      useFavoritesStore.getState().toggleFavorite(id);
    } catch (error) {
      Alert.alert('Favorite not updated', error instanceof PersistedActionError
        ? persistenceErrorMessage(error) : 'Please try again.');
    }
  }, []);
  return { ids, toggle };
}
