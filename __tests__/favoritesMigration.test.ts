import { loadTestCatalogue } from '../test-utils/recipeCatalogue';
import type { Recipe } from '../src/types/recipe';
jest.mock('react-native-mmkv', () => {
  const data = new Map<string, string>();
  return { createMMKV: () => ({
    getString: (key: string) => data.get(key),
    set: (key: string, value: string) => data.set(key, value),
    remove: (key: string) => data.delete(key),
  }) };
});
jest.mock('react-native-quick-crypto', () => require('crypto'));

import { migrateLegacyFavorites } from '../src/store/migrateFavorites';
import { storage, zustandStorage } from '../src/store/storage';
import { useAuthStore } from '../src/store/useAuthStore';
import { selectFavoriteRecipeIds, useFavoritesStore } from '../src/store/useFavoritesStore';
import { useRecipesStore } from '../src/store/useRecipesStore';
import { RecipeNotFoundError } from '../src/repositories/RecipeNotFoundError';

let bundledRecipes: Recipe[];
beforeAll(async () => { bundledRecipes = await loadTestCatalogue(); });

const legacy = (favoritesByUser: unknown) => JSON.stringify({
  state: { recipesByUser: {}, favoritesByUser, simulateRepositoryErrors: true }, version: 1,
});
const destination = (favoritesByUser: unknown, migrated = false) => JSON.stringify({
  state: { favoritesByUser, legacyFavoritesMigrated: migrated }, version: 1,
});
const ids = (userId: string | null) => selectFavoriteRecipeIds(userId)(useFavoritesStore.getState());

async function hydrate() {
  await useRecipesStore.persist.rehydrate();
  await useFavoritesStore.persist.rehydrate();
}

beforeEach(() => {
  storage.remove('recipes');
  storage.remove('favorites');
  useRecipesStore.setState({ recipesByUser: {}, catalogue: bundledRecipes, catalogueStatus: 'success', catalogueError: null });
  useFavoritesStore.setState({ favoritesByUser: {}, legacyFavoritesMigrated: false });
  storage.remove('recipes');
  storage.remove('favorites');
  useAuthStore.setState({ currentUserId: 'alice' });
});

afterEach(() => {
  jest.restoreAllMocks();
  useAuthStore.setState({ currentUserId: null });
  storage.remove('recipes');
  storage.remove('favorites');
});

it('toggles only visible recipes for the active account and restores favorites', async () => {
  const recipe = bundledRecipes[0];
  if (!recipe) throw new Error('Expected a bundled recipe');
  const { toggleFavorite } = useFavoritesStore.getState();
  expect(toggleFavorite(recipe.id)).toBe(true);
  useAuthStore.setState({ currentUserId: 'bob' });
  expect(ids('bob')).toEqual([]);
  expect(toggleFavorite(recipe.id)).toBe(true);
  useAuthStore.setState({ currentUserId: null });
  expect(ids(null)).toEqual([]);
  expect(() => toggleFavorite(recipe.id)).toThrow('Sign in');
  useAuthStore.setState({ currentUserId: 'alice' });
  expect(() => toggleFavorite('missing')).toThrow(RecipeNotFoundError);
  const saved = storage.getString('favorites');
  if (!saved) throw new Error('Expected persisted favorites');
  useFavoritesStore.setState({ favoritesByUser: {} });
  storage.set('favorites', saved);
  await useFavoritesStore.persist.rehydrate();
  expect(ids('alice')).toEqual([recipe.id]);
  expect(ids('bob')).toEqual([recipe.id]);
  expect(toggleFavorite(recipe.id)).toBe(false);
  expect(ids('bob')).toEqual([recipe.id]);
});

it('merges all users without overwriting destination and never reimports removed IDs', async () => {
  const old = legacy({ alice: ['a', 'shared', 'a'], bob: ['b'] });
  storage.set('recipes', old);
  storage.set('favorites', destination({ alice: ['existing', 'shared'], carol: ['c'] }));
  await hydrate();
  await Promise.all([migrateLegacyFavorites(), migrateLegacyFavorites()]);
  expect(ids('alice')).toEqual(['existing', 'shared', 'a']);
  expect(ids('bob')).toEqual(['b']);
  expect(ids('carol')).toEqual(['c']);
  expect(storage.getString('recipes')).toBe(old);
  useFavoritesStore.setState({ favoritesByUser: { alice: ['existing'], bob: ['b'], carol: ['c'] } });
  await migrateLegacyFavorites();
  expect(ids('alice')).toEqual(['existing']);
  await useFavoritesStore.persist.rehydrate();
  expect(ids('alice')).toEqual(['existing']);
});

it('handles absent and malformed legacy favorites without discarding the old record', async () => {
  await hydrate();
  await migrateLegacyFavorites();
  expect(ids('alice')).toEqual([]);
  useFavoritesStore.setState({ favoritesByUser: {}, legacyFavoritesMigrated: false });
  storage.remove('favorites');
  const old = legacy({ alice: ['valid', null, 42, ''], bob: 'invalid', carol: ['c'] });
  storage.set('recipes', old);
  await hydrate();
  await migrateLegacyFavorites();
  expect(ids('alice')).toEqual(['valid']);
  expect(ids('bob')).toEqual([]);
  expect(ids('carol')).toEqual(['c']);
  expect(storage.getString('recipes')).toBe(old);
});

it('leaves legacy data intact on write failure and retries successfully', async () => {
  const old = legacy({ alice: ['a'] });
  storage.set('recipes', old);
  await hydrate();
  const write = jest.spyOn(zustandStorage, 'setItem').mockImplementationOnce(() => { throw new Error('Storage unavailable'); });
  await expect(migrateLegacyFavorites()).rejects.toThrow('Storage unavailable');
  expect(storage.getString('recipes')).toBe(old);
  expect(storage.getString('favorites')).toBeUndefined();
  write.mockRestore();
  await migrateLegacyFavorites();
  expect(ids('alice')).toEqual(['a']);
});

it('does not overwrite an invalid destination', async () => {
  const old = legacy({ alice: ['a'] });
  const invalid = destination({ alice: 'invalid' });
  storage.set('recipes', old);
  storage.set('favorites', invalid);
  await hydrate();
  await expect(migrateLegacyFavorites()).rejects.toThrow('invalid');
  expect(storage.getString('recipes')).toBe(old);
  expect(storage.getString('favorites')).toBe(invalid);
});
