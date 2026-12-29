import { loadTestCatalogue } from '../test-utils/recipeCatalogue';
import { recipeRepository } from '../src/repositories/recipeRepository';
import { storage } from '../src/store/storage';
import { migrateLegacyFavorites } from '../src/store/migrateFavorites';
import { useFavoritesStore } from '../src/store/useFavoritesStore';
import { useRecipesStore } from '../src/store/useRecipesStore';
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

let recipes: Recipe[];
beforeAll(async () => { recipes = await loadTestCatalogue(); });
beforeEach(() => {
  useRecipesStore.setState({ catalogue: [], catalogueStatus: 'idle', catalogueError: null, recipesByUser: {} });
  useFavoritesStore.setState({ favoritesByUser: {}, legacyFavoritesMigrated: false });
  storage.remove('recipes');
  storage.remove('favorites');
});
afterEach(() => { jest.restoreAllMocks(); });

it('imports the bundled JSON only from the repository in production source', () => {
  const fs = require('fs') as {
    readdirSync: (path: string, options: { withFileTypes: true }) => {
      name: string; isDirectory: () => boolean;
    }[];
    readFileSync: (path: string, encoding: 'utf8') => string;
  };
  function findImports(directory: string): string[] {
    return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
      const path = `${directory}/${entry.name}`;
      if (entry.isDirectory()) return findImports(path);
      return /\.[jt]sx?$/.test(entry.name) && fs.readFileSync(path, 'utf8').includes('recipes.json')
        ? [path.slice('src/'.length)] : [];
    });
  }
  expect(findImports('src')).toEqual(['repositories/recipeRepository.ts']);
});

it('shares an in-flight request and caches the result without persisting the catalogue', async () => {
  let finish!: (value: Recipe[]) => void;
  const response = new Promise<Recipe[]>(resolve => { finish = resolve; });
  const request = jest.spyOn(recipeRepository, 'getAll').mockReturnValue(response);
  expect(useRecipesStore.getState().catalogueStatus).toBe('idle');
  const first = useRecipesStore.getState().loadCatalogue();
  const second = useRecipesStore.getState().loadCatalogue();
  expect(first).toBe(second);
  expect(useRecipesStore.getState().catalogueStatus).toBe('loading');
  finish(recipes);
  await first;
  expect(request).toHaveBeenCalledTimes(1);
  expect(useRecipesStore.getState().catalogue).toEqual(recipes);
  expect(useRecipesStore.getState().catalogueStatus).toBe('success');
  await useRecipesStore.getState().loadCatalogue();
  expect(request).toHaveBeenCalledTimes(1);
  expect(storage.getString('recipes')).not.toContain('catalogue');
});

it('exposes repository failure and retries successfully', async () => {
  const request = jest.spyOn(recipeRepository, 'getAll')
    .mockRejectedValueOnce(new Error('Simulated failure')).mockResolvedValueOnce(recipes);
  await useRecipesStore.getState().loadCatalogue();
  expect(useRecipesStore.getState().catalogueStatus).toBe('error');
  expect(useRecipesStore.getState().catalogueError).toBeTruthy();
  await useRecipesStore.getState().loadCatalogue();
  expect(useRecipesStore.getState().catalogueStatus).toBe('success');
  expect(useRecipesStore.getState().catalogueError).toBeNull();
  expect(request).toHaveBeenCalledTimes(2);
});

it('migrates legacy favorites before loading and preserves them through hydration', async () => {
  const recipe = recipes[0];
  if (!recipe) throw new Error('Expected a bundled recipe');
  storage.set('recipes', JSON.stringify({
    state: { recipesByUser: {}, favoritesByUser: { alice: [recipe.id] }, simulateRepositoryErrors: false }, version: 1,
  }));
  await useRecipesStore.persist.rehydrate();
  await migrateLegacyFavorites();
  jest.spyOn(recipeRepository, 'getAll').mockResolvedValue(recipes);
  await useRecipesStore.getState().loadCatalogue();
  await useRecipesStore.persist.rehydrate();
  await useFavoritesStore.persist.rehydrate();
  expect(useFavoritesStore.getState().favoritesByUser.alice).toEqual([recipe.id]);
  expect(useRecipesStore.getState().catalogue).toEqual(recipes);
});
