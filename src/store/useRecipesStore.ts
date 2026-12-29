import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { RecipeNotFoundError } from '../repositories/RecipeNotFoundError';
import { bindRecipeFailureSimulationPreference, recipeRepository } from '../repositories/recipeRepository';
import type { Recipe, RecipeDraft } from '../types/recipe';
import { isRecipe } from '../utils/isRecipe';
import { jsonStorage } from './storage';
import { PersistedActionError, runPersistedAction } from './runPersistedAction';
import { useAuthStore } from './useAuthStore';
import { useFavoritesStore } from './useFavoritesStore';

type RecipesState = {
  recipesByUser: Record<string, Recipe[]>;
  catalogue: readonly Recipe[];
  catalogueStatus: 'idle' | 'loading' | 'success' | 'error';
  catalogueError: string | null;
  simulateRepositoryErrors: boolean;
};

type RecipesActions = {
  loadCatalogue: () => Promise<void>;
  setSimulateRepositoryErrors: (enabled: boolean) => void;
  createRecipe: (draft: RecipeDraft) => Recipe;
  updateRecipe: (id: string, draft: RecipeDraft) => Recipe;
  deleteRecipe: (id: string) => boolean;
};

const NO_RECIPES: Recipe[] = [];
const OWNED_IMAGE_PATH = /^recipe-images\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|heic)$/i;

const NO_CATALOGUE: readonly Recipe[] = [];
// Share the in-flight request across screens and repeated mounts.
let catalogueRequest: Promise<void> | undefined;

// Zustand persist changes memory before writing to MMKV. Compensate failed writes
// at the store boundary so every caller gets the same behavior.
function persistRecipeChange(change: () => void): void {
  runPersistedAction(useRecipesStore, change);
}

function requireUserId(): string {
  const userId = useAuthStore.getState().currentUserId;
  if (!userId) {
    throw new Error('Sign in before changing recipes or favorites.');
  }
  return userId;
}

function makeRecipe(id: string, draft: RecipeDraft): Recipe {
  const candidate = { ...draft, id };
  if (
    !isRecipe(candidate) ||
    candidate.title.trim().length === 0 ||
    candidate.description.trim().length === 0 ||
    candidate.ingredients.length === 0 ||
    candidate.ingredients.some(item =>
      !item.name.trim() || !item.unit.trim() || item.quantity <= 0,
    ) ||
    candidate.instructions.some(step => !step.trim()) ||
    (candidate.image !== null && !OWNED_IMAGE_PATH.test(candidate.image))
  ) {
    throw new TypeError('Invalid recipe. Check the required fields and local image path.');
  }
  // Copy only domain fields so extra properties cannot be persisted.
  return {
    id,
    title: candidate.title,
    description: candidate.description,
    category: candidate.category,
    difficulty: candidate.difficulty,
    prepTimeMinutes: candidate.prepTimeMinutes,
    cookTimeMinutes: candidate.cookTimeMinutes,
    servings: candidate.servings,
    ingredients: candidate.ingredients.map(({ name, quantity, unit }) => ({ name, quantity, unit })),
    instructions: [...candidate.instructions],
    tags: [...candidate.tags],
    image: candidate.image,
  };
}

function newRecipeId(state: RecipesState): string {
  const taken = new Set(state.catalogue.map(recipe => recipe.id));
  for (const recipes of Object.values(state.recipesByUser)) {
    for (const recipe of recipes) {
      taken.add(recipe.id);
    }
  }
  const base = `user-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  let id = base;
  let suffix = 0;
  while (taken.has(id)) {
    suffix += 1;
    id = `${base}-${suffix}`;
  }
  return id;
}

export const useRecipesStore = create<RecipesState & RecipesActions>()(
  persist(
    (set, get) => ({
      recipesByUser: {},
      catalogue: NO_CATALOGUE,
      catalogueStatus: 'idle',
      catalogueError: null,
      loadCatalogue: () => {
        if (catalogueRequest) return catalogueRequest;
        if (get().catalogueStatus === 'success') return Promise.resolve();
        const request = Promise.resolve().then(() => recipeRepository.getAll()).then(
          catalogue => { set({ catalogue, catalogueStatus: 'success', catalogueError: null }); },
          () => { set({ catalogueStatus: 'error', catalogueError: 'Could not load recipes. Please try again.' }); },
        ).finally(() => { catalogueRequest = undefined; });
        catalogueRequest = request;
        set({ catalogueStatus: 'loading', catalogueError: null });
        return request;
      },
      simulateRepositoryErrors: true,
      setSimulateRepositoryErrors: enabled => set({ simulateRepositoryErrors: enabled }),

      createRecipe: draft => {
        const userId = requireUserId();
        const recipe = makeRecipe(newRecipeId(get()), draft);
        persistRecipeChange(() => set(state => ({
          recipesByUser: {
            ...state.recipesByUser,
            [userId]: [recipe, ...(state.recipesByUser[userId] ?? NO_RECIPES)],
          },
        })));
        return recipe;
      },

      updateRecipe: (id, draft) => {
        const userId = requireUserId();
        const recipes = get().recipesByUser[userId] ?? NO_RECIPES;
        if (!recipes.some(recipe => recipe.id === id)) {
          throw new RecipeNotFoundError(id);
        }
        const updated = makeRecipe(id, draft);
        persistRecipeChange(() => set(state => ({
          recipesByUser: {
            ...state.recipesByUser,
            [userId]: recipes.map(recipe => recipe.id === id ? updated : recipe),
          },
        })));
        return updated;
      },

      deleteRecipe: id => {
        const userId = requireUserId();
        const recipes = get().recipesByUser[userId] ?? NO_RECIPES;
        if (!recipes.some(recipe => recipe.id === id)) {
          return false;
        }
        const previous = get();
        persistRecipeChange(() => set(state => ({
          recipesByUser: {
            ...state.recipesByUser,
            [userId]: recipes.filter(recipe => recipe.id !== id),
          },
        })));
        try {
          useFavoritesStore.getState().removeFavorite(id);
        } catch (error) {
          // Restore the recipe if the second store cannot remove its favorite.
          // Both stores attempt their own rollback if an MMKV write throws.
          try {
            useRecipesStore.setState(previous, true);
          } catch {
            throw new PersistedActionError(true);
          }
          throw error;
        }
        // Image files may be shared. Deletion requires a separate reference-aware cleanup.
        return true;
      },

    }),
    {
      name: 'recipes',
      version: 1,
      storage: jsonStorage,
      // Ignore legacy favorites when restoring recipes. The migration reads the
      // original MMKV record before the gate opens.
      merge: (persisted, current) => {
        if (typeof persisted !== 'object' || persisted === null) return current;
        const saved = persisted as Partial<RecipesState>;
        return {
          ...current,
          recipesByUser: saved.recipesByUser ?? current.recipesByUser,
          simulateRepositoryErrors: saved.simulateRepositoryErrors ?? current.simulateRepositoryErrors,
        };
      },
      partialize: state => ({
        recipesByUser: state.recipesByUser,
        simulateRepositoryErrors: state.simulateRepositoryErrors,
      }),
    },
  ),
);

// MMKV hydration and subsequent changes are read at operation time.
bindRecipeFailureSimulationPreference(() => useRecipesStore.getState().simulateRepositoryErrors !== false);

export function selectUserRecipes(userId: string | null) {
  return (state: RecipesState): Recipe[] =>
    (userId ? state.recipesByUser[userId] : undefined) ?? NO_RECIPES;
}

export function selectVisibleRecipe(userId: string | null, id: string | undefined) {
  return (state: RecipesState): Recipe | undefined =>
    selectUserRecipes(userId)(state).find(recipe => recipe.id === id)
      ?? state.catalogue.find(recipe => recipe.id === id);
}

export function useUserRecipes(): Recipe[] {
  const userId = useAuthStore(state => state.currentUserId);
  return useRecipesStore(selectUserRecipes(userId));
}
