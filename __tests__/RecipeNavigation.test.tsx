import { loadTestCatalogue } from '../test-utils/recipeCatalogue';
import type { Recipe } from '../src/types/recipe';
import { useFavoritesStore } from '../src/store/useFavoritesStore';
import React from 'react';
import { Alert, Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { createNavigationContainerRef, NavigationContainer } from '@react-navigation/native';
import { MainTabsNavigator } from '../src/navigation/MainTabsNavigator';
import type { MainTabParamList } from '../src/navigation/types';
import { recipeRepository } from '../src/repositories/recipeRepository';
import { useAuthStore } from '../src/store/useAuthStore';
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
jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('react-native-file-access', () => ({
  Dirs: { DocumentDir: '/documents' },
  FileSystem: {
    isDir: jest.fn().mockResolvedValue(true),
    mkdir: jest.fn().mockResolvedValue(undefined),
    exists: jest.fn().mockResolvedValue(false),
    cp: jest.fn().mockResolvedValue(undefined),
    unlink: jest.fn().mockResolvedValue(undefined),
  },
}));
jest.mock('react-native-image-picker', () => ({ launchImageLibrary: jest.fn() }));
jest.mock('react-native-vision-camera', () => ({
  Camera: () => null,
  useCameraDevice: () => undefined,
  useCameraPermission: () => ({ hasPermission: false, canRequestPermission: false }),
  usePhotoOutput: () => ({}),
}));

let bundledRecipes: Recipe[];
beforeAll(async () => { bundledRecipes = await loadTestCatalogue(); });

const draft: RecipeDraft = {
  title: 'Tomato soup', description: 'A warm soup.', category: 'lunch', difficulty: 'easy',
  prepTimeMinutes: 10, cookTimeMinutes: 20, servings: 2,
  ingredients: [{ name: 'Tomato', quantity: 2, unit: 'pieces' }],
  instructions: ['Chop tomatoes.'], tags: [], image: 'recipe-images/soup.jpg',
};

const navigation = createNavigationContainerRef<MainTabParamList>();
let renderer: ReactTestRenderer;

function pressText(label: string): void {
  const matches = renderer.root.findAllByType(Text).filter(node => node.props.children === label);
  const text = matches[matches.length - 1];
  let button = text?.parent;
  while (button && typeof button.props.onPress !== 'function') {
    button = button.parent;
  }
  if (!button) throw new Error(`Button not found: ${label}`);
  button.props.onPress();
}

function input(label: string, value: string): void {
  const field = renderer.root.findAll(node =>
    node.props.accessibilityLabel === label && typeof node.props.onChangeText === 'function',
  )[0];
  if (!field) {
    throw new Error(`Input not found: ${label}`);
  }
  field.props.onChangeText(value);
}

async function renderTabs(): Promise<void> {
  await act(async () => {
    renderer = create(<NavigationContainer ref={navigation}><MainTabsNavigator /></NavigationContainer>);
  });
  await act(async () => { navigation.navigate('MyRecipesTab'); });
}

beforeEach(() => {
  useAuthStore.setState({ currentUserId: 'user-a' });
  useRecipesStore.setState({ recipesByUser: {}, catalogue: [], catalogueStatus: 'idle', catalogueError: null });
  useFavoritesStore.setState({ favoritesByUser: {} });
  jest.spyOn(recipeRepository, 'getAll').mockResolvedValue([...bundledRecipes]);
});

afterEach(async () => {
  await act(async () => { renderer?.unmount(); });
  jest.restoreAllMocks();
  useRecipesStore.setState({ recipesByUser: {} });
  useFavoritesStore.setState({ favoritesByUser: {} });
  useAuthStore.setState({ currentUserId: null });
});

it('creates, edits and confirms deletion through the My Recipes stack', async () => {
  await renderTabs();
  await act(async () => { pressText('Create recipe'); });
  await act(async () => {
    input('Recipe title', draft.title);
    input('Recipe description', draft.description);
    input('Preparation time in minutes', '10');
    input('Cooking time in minutes', '20');
    input('Ingredient 1 name', 'Tomato');
    input('Ingredient 1 quantity', '2');
    input('Ingredient 1 unit', 'pieces');
    input('Preparation step 1', 'Chop tomatoes.');
    pressText('lunch');
    pressText('easy');
  });
  await act(async () => { pressText('Create recipe'); });
  const recipe = useRecipesStore.getState().recipesByUser['user-a']?.[0];
  if (!recipe) {
    throw new Error('Recipe was not created.');
  }
  expect(navigation.getCurrentRoute()?.name).toBe('MyRecipes');
  await act(async () => { pressText('Created by me'); });
  await act(async () => { pressText(draft.title); });
  await act(async () => { pressText('Add to favorites'); });
  expect(useFavoritesStore.getState().favoritesByUser['user-a']).toEqual([recipe.id]);
  await act(async () => { pressText('Edit recipe'); });
  await act(async () => { input('Recipe title', 'Roasted soup'); });
  await act(async () => { pressText('Save changes'); });
  expect(navigation.getCurrentRoute()?.name).toBe('MyRecipes');
  expect(useRecipesStore.getState().recipesByUser['user-a']?.[0]?.title).toBe('Roasted soup');
  await act(async () => { pressText('Roasted soup'); });
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await act(async () => { pressText('Delete recipe'); });
  expect(useRecipesStore.getState().recipesByUser['user-a']).toHaveLength(1);
  const buttons = alert.mock.calls[0]?.[2];
  const confirm = buttons?.find(button => button.text === 'Delete');
  if (!confirm?.onPress) {
    throw new Error('Delete confirmation not found.');
  }
  await act(async () => { confirm.onPress?.(); });
  expect(useRecipesStore.getState().recipesByUser['user-a']).toEqual([]);
  expect(useFavoritesStore.getState().favoritesByUser['user-a']).toEqual([]);
  expect(navigation.getCurrentRoute()?.name).toBe('MyRecipes');
});

it('keeps the form open and its draft intact when saving fails', async () => {
  const recipe = useRecipesStore.getState().createRecipe(draft);
  await renderTabs();
  await act(async () => {
    navigation.navigate('MyRecipesTab', { screen: 'RecipeForm', params: { mode: 'edit', recipeId: recipe.id } });
  });
  await act(async () => { input('Recipe title', 'Unsaved title'); });
  const update = useRecipesStore.getState().updateRecipe;
  useRecipesStore.setState({ updateRecipe: () => { throw new Error('Storage unavailable'); } });
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  try {
    await act(async () => { pressText('Save changes'); });
    expect(navigation.getCurrentRoute()?.name).toBe('RecipeForm');
    expect(alert).toHaveBeenCalledWith('Recipe not saved', expect.any(String));
    expect(renderer.root.findAll(field => field.props.accessibilityLabel === 'Recipe title' && typeof field.props.onChangeText === 'function')[0]?.props.value)
      .toBe('Unsaved title');
    expect(useRecipesStore.getState().recipesByUser['user-a']?.[0]?.image).toBe(draft.image);
  } finally {
    useRecipesStore.setState({ updateRecipe: update });
  }
});

it('does not open another user’s recipe for editing', async () => {
  const recipe = useRecipesStore.getState().createRecipe(draft);
  useAuthStore.setState({ currentUserId: 'user-b' });
  await renderTabs();
  await act(async () => {
    navigation.navigate('MyRecipesTab', { screen: 'RecipeForm', params: { mode: 'edit', recipeId: recipe.id } });
  });
  expect(renderer.root.findAll(node => node.props.accessibilityLabel === 'Recipe title' && typeof node.props.onChangeText === 'function')).toHaveLength(0);
  expect(renderer.root.findAllByType(Text).some(node => node.props.children === 'This recipe was not found in your collection.')).toBe(true);
});

it('keeps personal recipes and available favorites usable when the catalogue fails', async () => {
  const own = useRecipesStore.getState().createRecipe(draft);
  useAuthStore.setState({ currentUserId: 'user-b' });
  const other = useRecipesStore.getState().createRecipe({ ...draft, title: 'Private soup' });
  useAuthStore.setState({ currentUserId: 'user-a' });
  const bundled = bundledRecipes[0];
  if (!bundled) throw new Error('Expected a bundled recipe.');
  useFavoritesStore.setState({ favoritesByUser: { 'user-a': [own.id, bundled.id], 'user-b': [other.id] } });
  jest.mocked(recipeRepository.getAll).mockRejectedValueOnce(new Error('Simulated failure'));

  await renderTabs();
  expect(renderer.root.findAllByType(Text).some(node => node.props.children === 'Some favorite recipes couldn’t be loaded.')).toBe(true);
  expect(renderer.root.findAllByType(Text).some(node => node.props.children === other.title)).toBe(false);
  await act(async () => { pressText(own.title); });
  expect(navigation.getCurrentRoute()?.params).toMatchObject({ recipeId: own.id });
  await act(async () => { navigation.goBack(); });
  await act(async () => { pressText('Created by me'); });
  expect(renderer.root.findAllByType(Text).some(node => node.props.children === own.title)).toBe(true);
  await act(async () => { pressText('Create recipe'); });
  expect(navigation.getCurrentRoute()?.name).toBe('RecipeForm');
  await act(async () => { navigation.goBack(); });
  await act(async () => { pressText('Favorites'); });
  await act(async () => { pressText('Try again'); });
  expect(useRecipesStore.getState().catalogueStatus).toBe('success');
  expect(renderer.root.findAllByType(Text).some(node => node.props.children === bundled.title)).toBe(true);
});
