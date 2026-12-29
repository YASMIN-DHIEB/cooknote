import { loadTestCatalogue } from '../test-utils/recipeCatalogue';
import { recipeRepository } from '../src/repositories/recipeRepository';
import type { Recipe } from '../src/types/recipe';
import { useFavoritesStore } from '../src/store/useFavoritesStore';
import React from 'react';
import { Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { ProfileScreen } from '../src/screens/ProfileScreen';
import { useAuthStore } from '../src/store/useAuthStore';
import { storage } from '../src/store/storage';
import type { StoredUser } from '../src/types/user';
import { useRecipesStore } from '../src/store/useRecipesStore';
import { useJournalStore } from '../src/store/useJournalStore';
import type { RecipeDraft } from '../src/types/recipe';
import type { JournalDraft } from '../src/types/journal';

jest.setTimeout(30000);

jest.mock('react-native-mmkv', () => {
  const mockData = new Map<string, string>();
  return { createMMKV: () => ({
    getString: (key: string) => mockData.get(key),
    set: (key: string, value: string) => mockData.set(key, value),
    remove: (key: string) => mockData.delete(key),
  }) };
});
jest.mock('react-native-quick-crypto', () => require('crypto'));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

const alice: StoredUser = {
  id: 'alice', name: 'Alice Martin', email: 'alice@example.com',
  passwordSalt: 'private-salt', passwordHash: 'private-hash',
};
const bob: StoredUser = {
  id: 'bob', name: 'Bob Martin', email: 'bob@example.com',
  passwordSalt: 'other-salt', passwordHash: 'other-hash',
};
const draft: RecipeDraft = {
  title: 'Soup', description: 'Tomato soup', category: 'lunch', difficulty: 'easy',
  prepTimeMinutes: 5, cookTimeMinutes: 10, servings: 2,
  ingredients: [{ name: 'Tomato', quantity: 2, unit: 'pieces' }],
  instructions: ['Simmer.'], tags: [], image: null,
};
const journalDraft: JournalDraft = {
  recipeId: 'r-001', recipeTitle: 'Soup', photoPath: null,
  date: '2026-12-24T12:00:00.000Z', rating: 4, comment: 'Good',
};
let renderer: ReactTestRenderer;

const text = () => renderer.root.findAllByType(Text).map(node => node.props.children);

let catalogue: Recipe[];
beforeAll(async () => { catalogue = await loadTestCatalogue(); });

beforeEach(async () => {
  useRecipesStore.setState({ catalogue: [], catalogueStatus: 'idle', catalogueError: null });
  jest.spyOn(recipeRepository, 'getAll').mockResolvedValue(catalogue);
  useRecipesStore.setState({ recipesByUser: {}, simulateRepositoryErrors: true });
  useFavoritesStore.setState({ favoritesByUser: {} });
  useJournalStore.setState({ entriesByUser: {} });
  useAuthStore.setState({ users: [alice, bob], currentUserId: alice.id });
  await act(async () => { renderer = create(<ProfileScreen />); });
});

afterEach(async () => {
  jest.restoreAllMocks();
  await act(async () => { renderer.unmount(); });
  useAuthStore.setState({ users: [], currentUserId: null, status: 'idle', error: null });
  useRecipesStore.setState({ recipesByUser: {}, simulateRepositoryErrors: true });
  useFavoritesStore.setState({ favoritesByUser: {} });
  useJournalStore.setState({ entriesByUser: {} });
});

function statsText(): string[] {
  return text().map(value => Array.isArray(value) ? value.join('') : String(value));
}

it('shows a placeholder for an empty journal', () => {
  expect(statsText()).toContain('Average journal rating: —');
});

it('updates the average on add, edit and delete and isolates it by account', async () => {
  await act(async () => {
    useJournalStore.getState().addEntry(journalDraft);
    useJournalStore.getState().addEntry({ ...journalDraft, rating: 2 });
  });
  expect(statsText()).toContain('Average journal rating: 3.0 / 5');
  const entry = useJournalStore.getState().entriesByUser[alice.id]?.[0];
  if (!entry) throw new Error('Journal entry missing.');
  await act(async () => { useJournalStore.getState().updateEntry(entry.id, { rating: 5 }); });
  expect(statsText()).toContain('Average journal rating: 4.5 / 5');
  await act(async () => { useJournalStore.getState().removeEntry(entry.id); });
  expect(statsText()).toContain('Average journal rating: 4.0 / 5');
  await act(async () => {
    useAuthStore.setState({ currentUserId: bob.id });
    useJournalStore.getState().addEntry({ ...journalDraft, rating: 1 });
  });
  expect(statsText()).toContain('Average journal rating: 1.0 / 5');
  await act(async () => { useAuthStore.setState({ currentUserId: alice.id }); });
  expect(statsText()).toContain('Average journal rating: 4.0 / 5');
});

it('updates real statistics and isolates them when accounts change', async () => {
  await act(async () => {
    const recipe = useRecipesStore.getState().createRecipe(draft);
    useFavoritesStore.getState().toggleFavorite(recipe.id);
    useJournalStore.getState().addEntry({
      recipeId: recipe.id, recipeTitle: recipe.title, photoPath: null,
      date: '2026-12-24T12:00:00.000Z', rating: 4, comment: 'Good',
    });
  });
  expect(statsText()).toEqual(expect.arrayContaining(['Recipes created: 1', 'Favorite recipes: 1', 'Journal entries: 1']));
  await act(async () => { useAuthStore.setState({ currentUserId: bob.id }); });
  expect(statsText()).toEqual(expect.arrayContaining(['Recipes created: 0', 'Favorite recipes: 0', 'Journal entries: 0']));
  await act(async () => { useAuthStore.setState({ currentUserId: 'missing' }); });
  expect(statsText()).not.toContain('Recipes created: 0');
  await act(async () => { useAuthStore.setState({ currentUserId: alice.id }); });
  expect(statsText()).toContain('Journal entries: 1');
});

it('persists the accessible error simulation switch and restores it', async () => {
  const toggle = renderer.root.findAll(node => node.props.accessibilityLabel === 'Simulate repository errors' && typeof node.props.onValueChange === 'function').at(-1);
  if (!toggle) throw new Error('Simulation switch missing.');
  expect(toggle.props.value).toBe(true);
  await act(async () => { toggle.props.onValueChange(false); });
  const saved = storage.getString('recipes');
  if (!saved) throw new Error('Recipe preferences not persisted.');
  await act(async () => {
    useRecipesStore.getState().setSimulateRepositoryErrors(true);
    storage.set('recipes', saved);
    await useRecipesStore.persist.rehydrate();
  });
  expect(useRecipesStore.getState().simulateRepositoryErrors).toBe(false);
});

it('shows only the current user’s profile information', () => {
  expect(text()).toEqual(expect.arrayContaining([alice.name, alice.email]));
  expect(text()).not.toContain(bob.name);
  expect(text()).not.toContain(alice.passwordHash);
  expect(text()).not.toContain(alice.passwordSalt);
});

it('handles a missing user and still allows logout', async () => {
  await act(async () => { useAuthStore.setState({ currentUserId: 'missing' }); });
  expect(text()).toContain('Your profile could not be found. Please log in again.');
  expect(text()).not.toContain(alice.name);
  const button = renderer.root.findAll(node => node.props.accessibilityLabel === 'Log out' && typeof node.props.onPress === 'function')[0];
  if (!button) throw new Error('Logout button missing.');
  await act(async () => { button.props.onPress(); });
  expect(useAuthStore.getState().currentUserId).toBeNull();
});

it('logs out without deleting the stored account', async () => {
  const button = renderer.root.findAll(node => node.props.accessibilityLabel === 'Log out' && typeof node.props.onPress === 'function')[0];
  if (!button) throw new Error('Logout button missing.');
  await act(async () => { button.props.onPress(); });
  expect(useAuthStore.getState().currentUserId).toBeNull();
  expect(useAuthStore.getState().users).toEqual([alice, bob]);
  const saved = storage.getString('auth');
  expect(saved && JSON.parse(saved).state.currentUserId).toBeNull();
});
