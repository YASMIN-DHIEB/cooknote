import { loadTestCatalogue } from '../test-utils/recipeCatalogue';
import type { Recipe } from '../src/types/recipe';
import React from 'react';
import { Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { createNavigationContainerRef, NavigationContainer } from '@react-navigation/native';
import { MainTabsNavigator } from '../src/navigation/MainTabsNavigator';
import type { MainTabParamList } from '../src/navigation/types';
import { recipeRepository } from '../src/repositories/recipeRepository';
import { useAuthStore } from '../src/store/useAuthStore';
import { useJournalStore } from '../src/store/useJournalStore';
import { useRecipesStore } from '../src/store/useRecipesStore';
import type { RecipeDraft } from '../src/types/recipe';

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
jest.mock('react-native-file-access', () => ({ Dirs: { DocumentDir: '/documents' }, FileSystem: {} }));
jest.mock('react-native-image-picker', () => ({ launchImageLibrary: jest.fn() }));
jest.mock('react-native-vision-camera', () => ({ Camera: () => null, useCameraDevice: () => undefined }));
jest.mock('../src/screens/RecipeQrScannerScreen', () => {
  const ReactMock = require('react') as typeof import('react');
  const { Pressable, Text: NativeText } = require('react-native') as typeof import('react-native');
  const { parseRecipeQr } = require('../src/utils/recipeQr') as typeof import('../src/utils/recipeQr');
  return { RecipeQrScannerScreen: ({ onRecipe }: { onRecipe: (id: string) => boolean }) =>
    ReactMock.createElement(Pressable, { onPress: () => {
      const id = parseRecipeQr(mockQrPayload);
      if (id !== null) mockAccepted = onRecipe(id);
    } },
      ReactMock.createElement(NativeText, null, 'Simulate scan')) };
});

let mockQrPayload = 'cooknote://recipe/breakfast-shakshuka';
let mockAccepted: boolean | undefined;
let bundledRecipes: Recipe[];
beforeAll(async () => { bundledRecipes = await loadTestCatalogue(); });
const navigation = createNavigationContainerRef<MainTabParamList>();
let renderer: ReactTestRenderer;

function press(label: string): void {
  const nodes = renderer.root.findAllByType(Text).filter(node => node.props.children === label);
  let button = nodes[nodes.length - 1]?.parent;
  while (button && typeof button.props.onPress !== 'function') button = button.parent;
  if (!button) throw new Error(`Button not found: ${label}`);
  button.props.onPress();
}

beforeEach(() => {
  mockQrPayload = 'cooknote://recipe/breakfast-shakshuka';
  mockAccepted = undefined;
  useAuthStore.setState({ currentUserId: 'alice' });
  useJournalStore.setState({ entriesByUser: {} });
  useRecipesStore.setState({ recipesByUser: {}, catalogue: [], catalogueStatus: 'idle', catalogueError: null });
  jest.spyOn(recipeRepository, 'getAll').mockResolvedValue([...bundledRecipes]);
});

it('rejects unknown and other users’ QR recipes, and accepts a legacy payload', async () => {
  const draft: RecipeDraft = {
    title: 'Bob soup', description: 'Soup', category: 'lunch', difficulty: 'easy',
    prepTimeMinutes: 10, cookTimeMinutes: 10, servings: 1,
    ingredients: [{ name: 'Tomato', quantity: 1, unit: 'piece' }],
    instructions: ['Simmer.'], tags: [], image: null,
  };
  useAuthStore.setState({ currentUserId: 'bob' });
  const other = useRecipesStore.getState().createRecipe(draft);
  useAuthStore.setState({ currentUserId: 'alice' });
  await act(async () => { renderer = create(<NavigationContainer ref={navigation}><MainTabsNavigator /></NavigationContainer>); });
  await act(async () => { navigation.navigate('JournalTab'); });
  await act(async () => { press('Scan recipe QR'); });
  for (const id of ['missing', other.id]) {
    mockQrPayload = `cooknote://recipe/${id}`;
    await act(async () => { press('Simulate scan'); });
    expect(mockAccepted).toBe(false);
    expect(navigation.getCurrentRoute()?.name).toBe('QrScanner');
  }
  mockQrPayload = 'cooknote:recipe:breakfast-shakshuka';
  await act(async () => { press('Simulate scan'); });
  expect(mockAccepted).toBe(true);
  expect(navigation.getCurrentRoute()?.params).toMatchObject({ recipeId: 'breakfast-shakshuka' });
});

afterEach(async () => {
  await act(async () => { renderer?.unmount(); });
  jest.restoreAllMocks();
  useAuthStore.setState({ currentUserId: null });
});

it('opens the journal scanner and preselects the scanned recipe in the form', async () => {
  await act(async () => { renderer = create(<NavigationContainer ref={navigation}><MainTabsNavigator /></NavigationContainer>); });
  await act(async () => { navigation.navigate('JournalTab'); });
  await act(async () => { press('Scan recipe QR'); });
  expect(navigation.getCurrentRoute()?.name).toBe('QrScanner');
  await act(async () => { press('Simulate scan'); });
  expect(navigation.getCurrentRoute()?.name).toBe('JournalForm');
  await act(async () => {
    const rating = renderer.root.findAll(node => node.props.testID === 'rating-1' && typeof node.props.onPress === 'function')[0];
    if (!rating) throw new Error('Rating not found.');
    rating.props.onPress();
  });
  await act(async () => { press('Save'); });
  expect(useJournalStore.getState().entriesByUser.alice?.[0]).toMatchObject({ recipeId: 'breakfast-shakshuka', rating: 1 });
  expect(navigation.getCurrentRoute()?.name).toBe('JournalList');
});

it('offers only the active user’s created recipes for journal association', async () => {
  const draft: RecipeDraft = {
    title: 'Alice soup', description: 'Soup', category: 'lunch', difficulty: 'easy',
    prepTimeMinutes: 10, cookTimeMinutes: 10, servings: 1,
    ingredients: [{ name: 'Tomato', quantity: 1, unit: 'piece' }],
    instructions: ['Simmer.'], tags: [], image: null,
  };
  const recipe = useRecipesStore.getState().createRecipe(draft);
  useAuthStore.setState({ currentUserId: 'bob' });
  const other = useRecipesStore.getState().createRecipe({ ...draft, title: 'Bob soup' });
  useAuthStore.setState({ currentUserId: 'alice' });
  await act(async () => { renderer = create(<NavigationContainer ref={navigation}><MainTabsNavigator /></NavigationContainer>); });
  await act(async () => { navigation.navigate('JournalTab', { screen: 'JournalForm' }); });
  const findChoice = (id: string) => renderer.root.findAll(node => node.props.testID === `recipe-${id}` && typeof node.props.onPress === 'function')[0];
  expect(findChoice(other.id)).toBeUndefined();
  const choice = findChoice(recipe.id);
  if (!choice) throw new Error('Own recipe not available.');
  await act(async () => { choice.props.onPress(); });
  await act(async () => {
    const rating = renderer.root.findAll(node => node.props.testID === 'rating-4' && typeof node.props.onPress === 'function')[0];
    if (!rating) throw new Error('Rating not found.');
    rating.props.onPress();
  });
  await act(async () => { press('Save'); });
  expect(useJournalStore.getState().entriesByUser.alice?.[0]?.recipeId).toBe(recipe.id);
});

it('keeps journal details readable during catalogue failure and opens the recipe after retry', async () => {
  const recipe = bundledRecipes[0];
  if (!recipe) throw new Error('Expected a bundled recipe.');
  useJournalStore.getState().addEntry({
    recipeId: recipe.id, recipeTitle: recipe.title, rating: 4,
    comment: 'Cooked for dinner', date: '2026-12-24T12:00:00.000Z',
    photoPath: 'recipe-images/dinner.jpg',
  });
  const entry = useJournalStore.getState().entriesByUser.alice?.[0];
  if (!entry) throw new Error('Entry not found.');
  jest.mocked(recipeRepository.getAll).mockRejectedValueOnce(new Error('Simulated failure'));
  await act(async () => { renderer = create(<NavigationContainer ref={navigation}><MainTabsNavigator /></NavigationContainer>); });
  await act(async () => { navigation.navigate('JournalTab', { screen: 'JournalDetail', params: { entryId: entry.id } }); });
  const visibleText = (label: string) => renderer.root.findAllByType(Text).some(node => node.props.children === label);
  expect(visibleText('Cooked for dinner')).toBe(true);
  expect(visibleText('Rating: 4 / 5')).toBe(true);
  expect(visibleText('The associated recipe couldn’t be loaded. Your journal entry is still available.')).toBe(true);
  await act(async () => { press('Try again'); });
  expect(useRecipesStore.getState().catalogueStatus).toBe('success');
  await act(async () => { press('View recipe'); });
  expect(navigation.getCurrentRoute()?.name).toBe('RecipeDetails');
  expect(navigation.getCurrentRoute()?.params).toMatchObject({ recipeId: recipe.id });
});

it('shows a missing association after a successful catalogue load', async () => {
  useJournalStore.getState().addEntry({
    recipeId: 'deleted', recipeTitle: 'Old soup', rating: 3,
    comment: 'Still readable', date: '2026-12-24T12:00:00.000Z', photoPath: null,
  });
  const entry = useJournalStore.getState().entriesByUser.alice?.[0];
  if (!entry) throw new Error('Entry not found.');
  await act(async () => { renderer = create(<NavigationContainer ref={navigation}><MainTabsNavigator /></NavigationContainer>); });
  await act(async () => { navigation.navigate('JournalTab', { screen: 'JournalDetail', params: { entryId: entry.id } }); });
  expect(renderer.root.findAllByType(Text).some(node => node.props.children === 'The associated recipe is no longer available.')).toBe(true);
  expect(renderer.root.findAllByType(Text).some(node => node.props.children === 'Still readable')).toBe(true);
});
