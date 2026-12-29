import { loadTestCatalogue } from '../test-utils/recipeCatalogue';
import type { Recipe } from '../src/types/recipe';
import { selectFavoriteRecipeIds, useFavoritesStore } from '../src/store/useFavoritesStore';
jest.mock('react-native-mmkv', () => {
  const mockData = new Map<string, string>();
  return {
    createMMKV: () => ({
      getString: (key: string) => mockData.get(key),
      set: (key: string, value: string) => mockData.set(key, value),
      remove: (key: string) => mockData.delete(key),
    }),
  };
});
jest.mock('react-native-quick-crypto', () => require('crypto'));

import { RecipeNotFoundError } from '../src/repositories/RecipeNotFoundError';
import { recipeRepository, RecipeRepositoryFailureError } from '../src/repositories/recipeRepository';
import { storage } from '../src/store/storage';
import { useAuthStore } from '../src/store/useAuthStore';
import { selectUserRecipes, useRecipesStore } from '../src/store/useRecipesStore';
import type { RecipeDraft } from '../src/types/recipe';

let bundledRecipes: Recipe[];
beforeAll(async () => { bundledRecipes = await loadTestCatalogue(); });

const draft: RecipeDraft = {
  title: 'Tomato soup',
  description: 'A simple tomato soup.',
  category: 'lunch',
  difficulty: 'easy',
  prepTimeMinutes: 10,
  cookTimeMinutes: 20,
  servings: 2,
  ingredients: [{ name: 'Tomato', quantity: 3, unit: 'pieces' }],
  instructions: ['Chop the tomatoes.', 'Simmer until soft.'],
  tags: ['soup'],
  image: 'recipe-images/soup-123.jpg',
};

const recipesOf = (userId: string | null) => selectUserRecipes(userId)(useRecipesStore.getState());
const favoritesOf = (userId: string | null) => selectFavoriteRecipeIds(userId)(useFavoritesStore.getState());

describe('useRecipesStore', () => {
  beforeEach(() => {
    useRecipesStore.setState({ recipesByUser: {}, catalogue: bundledRecipes, catalogueStatus: 'success', catalogueError: null });
    useFavoritesStore.setState({ favoritesByUser: {} });
    useAuthStore.setState({ currentUserId: 'user-a' });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    useRecipesStore.setState({ recipesByUser: {} });
    useFavoritesStore.setState({ favoritesByUser: {} });
    useAuthStore.setState({ currentUserId: null });
    storage.remove('recipes');
  });

  it('applies the persisted simulation setting to the default repository', async () => {
    jest.useFakeTimers();
    const random = jest.spyOn(Math, 'random').mockReturnValue(0.2);
    try {
      const failing = expect(recipeRepository.getById('missing')).rejects.toBeInstanceOf(RecipeRepositoryFailureError);
      await jest.advanceTimersByTimeAsync(800);
      await failing;

      useRecipesStore.getState().setSimulateRepositoryErrors(false);
      const missing = expect(recipeRepository.getById('missing')).rejects.toBeInstanceOf(RecipeNotFoundError);
      await jest.advanceTimersByTimeAsync(800);
      await missing;

      useRecipesStore.getState().setSimulateRepositoryErrors(true);
      random.mockReturnValue(0.5);
      const notFound = expect(recipeRepository.getById('missing')).rejects.toBeInstanceOf(RecipeNotFoundError);
      await jest.advanceTimersByTimeAsync(800);
      await notFound;
    } finally {
      useRecipesStore.getState().setSimulateRepositoryErrors(true);
      jest.useRealTimers();
    }
  });

  it('creates, updates and deletes only user recipes while preserving IDs and image paths', () => {
    const store = useRecipesStore.getState();
    const recipe = store.createRecipe(draft);
    expect(recipesOf('user-a')).toEqual([recipe]);
    expect(recipe.image).toBe(draft.image);
    expect(bundledRecipes).toHaveLength(21);

    const updated = store.updateRecipe(recipe.id, { ...draft, title: 'Roasted tomato soup' });
    expect(updated.id).toBe(recipe.id);
    expect(recipesOf('user-a')).toEqual([updated]);
    useFavoritesStore.getState().toggleFavorite(recipe.id);
    expect(store.deleteRecipe(recipe.id)).toBe(true);
    expect(recipesOf('user-a')).toEqual([]);
    expect(favoritesOf('user-a')).toEqual([]);
    expect(store.deleteRecipe(recipe.id)).toBe(false);
    expect(() => store.updateRecipe(recipe.id, draft)).toThrow(RecipeNotFoundError);
  });

  it('toggles bundled favorites without modifying the catalogue', () => {
    const bundled = bundledRecipes[0];
    if (!bundled) {
      throw new Error('Expected a bundled recipe.');
    }
    const store = useRecipesStore.getState();
    expect(useFavoritesStore.getState().toggleFavorite(bundled.id)).toBe(true);
    expect(favoritesOf('user-a')).toEqual([bundled.id]);
    expect(useFavoritesStore.getState().toggleFavorite(bundled.id)).toBe(false);
    expect(favoritesOf('user-a')).toEqual([]);
    expect(store.deleteRecipe(bundled.id)).toBe(false);
    expect(() => useFavoritesStore.getState().toggleFavorite('missing')).toThrow(RecipeNotFoundError);
  });

  it('isolates recipes and favorites across sessions and rejects unauthenticated writes', () => {
    const store = useRecipesStore.getState();
    const recipe = store.createRecipe(draft);
    useFavoritesStore.getState().toggleFavorite(recipe.id);
    useAuthStore.setState({ currentUserId: 'user-b' });
    expect(recipesOf('user-b')).toEqual([]);
    expect(favoritesOf('user-b')).toEqual([]);
    expect(() => store.updateRecipe(recipe.id, draft)).toThrow(RecipeNotFoundError);
    expect(store.deleteRecipe(recipe.id)).toBe(false);
    expect(() => useFavoritesStore.getState().toggleFavorite(recipe.id)).toThrow(RecipeNotFoundError);
    store.createRecipe({ ...draft, title: 'Second user soup' });
    useAuthStore.setState({ currentUserId: null });
    expect(recipesOf(null)).toEqual([]);
    expect(() => store.createRecipe(draft)).toThrow('Sign in');
    expect(() => useFavoritesStore.getState().toggleFavorite(recipe.id)).toThrow('Sign in');
    useAuthStore.setState({ currentUserId: 'user-a' });
    expect(recipesOf('user-a')).toEqual([recipe]);
    expect(favoritesOf('user-a')).toEqual([recipe.id]);
  });

  it('persists and rehydrates metadata and favorite IDs using the shared storage', async () => {
    const store = useRecipesStore.getState();
    const recipe = store.createRecipe(draft);
    useFavoritesStore.getState().toggleFavorite(recipe.id);
    const saved = storage.getString('recipes');
    if (saved === undefined) {
      throw new Error('Expected persisted recipes.');
    }
    const savedFavorites = storage.getString('favorites');
    expect(JSON.parse(saved)).toEqual({
      state: { recipesByUser: { 'user-a': [recipe] }, simulateRepositoryErrors: true },
      version: 1,
    });
    useRecipesStore.setState({ recipesByUser: {} });
    useFavoritesStore.setState({ favoritesByUser: {} });
    if (savedFavorites === undefined) throw new Error('Expected persisted favorites.');
    storage.set('recipes', saved);
    storage.set('favorites', savedFavorites);
    await useRecipesStore.persist.rehydrate();
    await useFavoritesStore.persist.rehydrate();
    expect(recipesOf('user-a')).toEqual([recipe]);
    expect(favoritesOf('user-a')).toEqual([recipe.id]);
    expect(typeof useRecipesStore.getState().createRecipe).toBe('function');
  });

  it('rejects invalid recipes and non-owned image paths without persisting them', () => {
    const store = useRecipesStore.getState();
    for (const image of ['file:///tmp/photo.jpg', 'data:image/png;base64,abc', '../photo.jpg', 'recipe-images/../photo.jpg']) {
      expect(() => store.createRecipe({ ...draft, image })).toThrow(TypeError);
    }
    expect(() => store.createRecipe({ ...draft, title: '  ' })).toThrow(TypeError);
    expect(() => store.createRecipe({ ...draft, ingredients: [] })).toThrow(TypeError);
    expect(() => store.createRecipe({ ...draft, instructions: [''] })).toThrow(TypeError);
    expect(recipesOf('user-a')).toEqual([]);
  });

  it('avoids ID collisions even with identical time and random values', () => {
    jest.spyOn(Date, 'now').mockReturnValue(12345);
    jest.spyOn(Math, 'random').mockReturnValue(0.5);
    const store = useRecipesStore.getState();
    const first = store.createRecipe(draft);
    useAuthStore.setState({ currentUserId: 'user-b' });
    const second = store.createRecipe(draft);
    expect(second.id).not.toBe(first.id);
    expect(bundledRecipes.some(recipe => recipe.id === second.id)).toBe(false);
  });

  it('persists only domain fields from a draft', () => {
    const withExtra = { ...draft, temporaryBytes: 'not for storage' };
    const recipe = useRecipesStore.getState().createRecipe(withExtra);
    expect(recipe).not.toHaveProperty('temporaryBytes');
  });
});
