import { loadTestCatalogue } from '../test-utils/recipeCatalogue';
import { PersistedActionError } from '../src/store/runPersistedAction';
import { storage, zustandStorage } from '../src/store/storage';
import { useAuthStore } from '../src/store/useAuthStore';
import { selectFavoriteRecipeIds, useFavoritesStore } from '../src/store/useFavoritesStore';
import { selectUserRecipes, useRecipesStore } from '../src/store/useRecipesStore';
import type { Recipe, RecipeDraft } from '../src/types/recipe';

jest.mock('react-native-mmkv', () => {
  const data = new Map<string, string>();
  return { createMMKV: () => ({
    getString: (key: string) => data.get(key),
    set: (key: string, value: string) => data.set(key, value),
    remove: (key: string) => data.delete(key),
  }) };
});
jest.mock('react-native-quick-crypto', () => require('crypto'));

const draft: RecipeDraft = {
  title: 'Soup', description: 'Tomato soup', category: 'lunch', difficulty: 'easy',
  prepTimeMinutes: 10, cookTimeMinutes: 20, servings: 2,
  ingredients: [{ name: 'Tomato', quantity: 2, unit: 'pieces' }],
  instructions: ['Simmer.'], tags: [], image: 'recipe-images/soup.jpg',
};
let catalogue: Recipe[];
beforeAll(async () => { catalogue = await loadTestCatalogue(); });

beforeEach(() => {
  useAuthStore.setState({ currentUserId: 'alice' });
  useRecipesStore.setState({ recipesByUser: {}, catalogue, catalogueStatus: 'success' });
  useFavoritesStore.setState({ favoritesByUser: {} });
});
afterEach(() => {
  jest.restoreAllMocks();
  useAuthStore.setState({ currentUserId: null });
  useRecipesStore.setState({ recipesByUser: {} });
  useFavoritesStore.setState({ favoritesByUser: {} });
  storage.remove('recipes');
  storage.remove('favorites');
});

const recipes = (user: string) => selectUserRecipes(user)(useRecipesStore.getState());
const favorites = (user: string) => selectFavoriteRecipeIds(user)(useFavoritesStore.getState());

/** Fail once, optionally after the native write has already taken effect. */
function failNextWrite(key: string, afterWrite = false) {
  const write = zustandStorage.setItem;
  let failed = false;
  return jest.spyOn(zustandStorage, 'setItem').mockImplementation((name, value) => {
    if (name === key && !failed) {
      failed = true;
      if (afterWrite) write(name, value);
      throw new Error('MMKV write failed');
    }
    return write(name, value);
  });
}

it('restores creation after a failed write and permits retry', () => {
  const before = storage.getString('recipes');
  failNextWrite('recipes', true);
  expect(() => useRecipesStore.getState().createRecipe(draft)).toThrow(PersistedActionError);
  expect(recipes('alice')).toEqual([]);
  expect(storage.getString('recipes')).toBe(before);
  const created = useRecipesStore.getState().createRecipe(draft);
  expect(recipes('alice')).toEqual([created]);
  expect(created.image).toBe(draft.image);
});

it('restores updates and their image paths after failure', () => {
  const original = useRecipesStore.getState().createRecipe(draft);
  const before = storage.getString('recipes');
  failNextWrite('recipes');
  const changed = { ...draft, title: 'Updated', image: 'recipe-images/new.jpg' };
  expect(() => useRecipesStore.getState().updateRecipe(original.id, changed)).toThrow(PersistedActionError);
  expect(recipes('alice')).toEqual([original]);
  expect(storage.getString('recipes')).toBe(before);
  expect(useRecipesStore.getState().updateRecipe(original.id, changed).image).toBe(changed.image);
});

it('restores a failed recipe deletion without changing favorites', () => {
  const recipe = useRecipesStore.getState().createRecipe(draft);
  useFavoritesStore.getState().toggleFavorite(recipe.id);
  const before = storage.getString('recipes');
  const beforeFavorites = storage.getString('favorites');
  failNextWrite('recipes', true);
  expect(() => useRecipesStore.getState().deleteRecipe(recipe.id)).toThrow(PersistedActionError);
  expect(recipes('alice')).toEqual([recipe]);
  expect(favorites('alice')).toEqual([recipe.id]);
  expect(storage.getString('recipes')).toBe(before);
  expect(storage.getString('favorites')).toBe(beforeFavorites);
  expect(useRecipesStore.getState().deleteRecipe(recipe.id)).toBe(true);
  expect(favorites('alice')).toEqual([]);
});

it('restores favorite additions and removals, keeping other accounts intact', () => {
  const recipe = catalogue[0];
  if (!recipe) throw new Error('Expected a bundled recipe.');
  useAuthStore.setState({ currentUserId: 'bob' });
  useFavoritesStore.getState().toggleFavorite(recipe.id);
  useAuthStore.setState({ currentUserId: 'alice' });
  const before = storage.getString('favorites');
  failNextWrite('favorites', true);
  expect(() => useFavoritesStore.getState().toggleFavorite(recipe.id)).toThrow(PersistedActionError);
  expect(favorites('alice')).toEqual([]);
  expect(favorites('bob')).toEqual([recipe.id]);
  expect(storage.getString('favorites')).toBe(before);
  expect(useFavoritesStore.getState().toggleFavorite(recipe.id)).toBe(true);
  const withFavorite = storage.getString('favorites');
  jest.restoreAllMocks();
  failNextWrite('favorites');
  expect(() => useFavoritesStore.getState().toggleFavorite(recipe.id)).toThrow(PersistedActionError);
  expect(favorites('alice')).toEqual([recipe.id]);
  expect(favorites('bob')).toEqual([recipe.id]);
  expect(storage.getString('favorites')).toBe(withFavorite);
  expect(useFavoritesStore.getState().toggleFavorite(recipe.id)).toBe(false);
});

it('compensates the recipe write if favorite cleanup fails, then retries safely', () => {
  const own = useRecipesStore.getState().createRecipe(draft);
  useFavoritesStore.getState().toggleFavorite(own.id);
  useAuthStore.setState({ currentUserId: 'bob' });
  const other = useRecipesStore.getState().createRecipe({ ...draft, title: 'Bob soup' });
  useFavoritesStore.getState().toggleFavorite(other.id);
  useAuthStore.setState({ currentUserId: 'alice' });
  const before = storage.getString('recipes');
  const beforeFavorites = storage.getString('favorites');
  failNextWrite('favorites', true);
  expect(() => useRecipesStore.getState().deleteRecipe(own.id)).toThrow(PersistedActionError);
  expect(recipes('alice')).toEqual([own]);
  expect(recipes('bob')).toEqual([other]);
  expect(favorites('alice')).toEqual([own.id]);
  expect(favorites('bob')).toEqual([other.id]);
  expect(storage.getString('recipes')).toBe(before);
  expect(storage.getString('favorites')).toBe(beforeFavorites);
  expect(useRecipesStore.getState().deleteRecipe(own.id)).toBe(true);
  expect(recipes('alice')).toEqual([]);
  expect(favorites('alice')).toEqual([]);
  expect(recipes('bob')).toEqual([other]);
  expect(favorites('bob')).toEqual([other.id]);
});

it('reports an unconfirmed rollback if compensation also fails', () => {
  const recipe = useRecipesStore.getState().createRecipe(draft);
  useFavoritesStore.getState().toggleFavorite(recipe.id);
  const write = zustandStorage.setItem;
  let recipeWrites = 0;
  jest.spyOn(zustandStorage, 'setItem').mockImplementation((name, value) => {
    if (name === 'recipes' && ++recipeWrites > 1) throw new Error('Recipe rollback failed');
    if (name === 'favorites') throw new Error('Favorite write and rollback failed');
    return write(name, value);
  });
  let failure: unknown;
  try { useRecipesStore.getState().deleteRecipe(recipe.id); } catch (error) { failure = error; }
  expect(failure).toBeInstanceOf(PersistedActionError);
  expect(failure).toMatchObject({ rollbackUnconfirmed: true });
  expect(recipes('alice')).toEqual([recipe]);
  expect(favorites('alice')).toEqual([recipe.id]);
});
