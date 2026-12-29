import { useMemo } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { RecipeNotFoundError } from '../repositories/RecipeNotFoundError';
import type { Recipe } from '../types/recipe';
import { jsonStorage } from './storage';
import { runPersistedAction } from './runPersistedAction';
import { useAuthStore } from './useAuthStore';
import { selectUserRecipes, selectVisibleRecipe, useRecipesStore } from './useRecipesStore';

type FavoritesState = {
  favoritesByUser: Record<string, string[]>;
  legacyFavoritesMigrated: boolean;
};

type FavoritesActions = {
  toggleFavorite: (id: string) => boolean;
  removeFavorite: (id: string) => void;
};

const NO_IDS: string[] = [];

export function selectFavoriteRecipeIds(userId: string | null) {
  return (state: FavoritesState): string[] =>
    (userId && Object.prototype.hasOwnProperty.call(state.favoritesByUser, userId)
      ? state.favoritesByUser[userId] : undefined) ?? NO_IDS;
}

function requireUserId(): string {
  const userId = useAuthStore.getState().currentUserId;
  if (!userId) throw new Error('Sign in before changing favorites.');
  return userId;
}

function persistFavoriteChange(change: () => void): void {
  runPersistedAction(useFavoritesStore, change);
}

export const useFavoritesStore = create<FavoritesState & FavoritesActions>()(
  persist(
    (set, get) => ({
      favoritesByUser: {},
      legacyFavoritesMigrated: false,
      toggleFavorite: id => {
        const userId = requireUserId();
        if (!selectVisibleRecipe(userId, id)(useRecipesStore.getState())) {
          throw new RecipeNotFoundError(id);
        }
        const favorites = selectFavoriteRecipeIds(userId)(get());
        const wasFavorite = favorites.includes(id);
        persistFavoriteChange(() => set(state => ({ favoritesByUser: {
          ...state.favoritesByUser,
          [userId]: wasFavorite ? favorites.filter(item => item !== id) : [...favorites, id],
        } })));
        return !wasFavorite;
      },
      removeFavorite: id => {
        const userId = requireUserId();
        const favorites = selectFavoriteRecipeIds(userId)(get());
        if (!favorites.includes(id)) return;
        persistFavoriteChange(() => set(state => ({ favoritesByUser: {
          ...state.favoritesByUser,
          [userId]: favorites.filter(item => item !== id),
        } })));
      },
    }),
    {
      name: 'favorites',
      version: 1,
      storage: jsonStorage,
      partialize: state => ({
        favoritesByUser: state.favoritesByUser,
        legacyFavoritesMigrated: state.legacyFavoritesMigrated,
      }),
    },
  ),
);

export function useFavoriteRecipes(): Recipe[] {
  const userId = useAuthStore(state => state.currentUserId);
  const recipes = useRecipesStore(selectUserRecipes(userId));
  const catalogue = useRecipesStore(state => state.catalogue);
  const ids = useFavoritesStore(selectFavoriteRecipeIds(userId));
  return useMemo(() => {
    const byId = new Map([...catalogue, ...recipes].map(recipe => [recipe.id, recipe]));
    return ids.flatMap(id => {
      const recipe = byId.get(id);
      return recipe === undefined ? [] : [recipe];
    });
  }, [catalogue, ids, recipes]);
}
