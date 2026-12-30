import { loadTestCatalogue } from '../test-utils/recipeCatalogue';
import type { Recipe } from '../src/types/recipe';
import { useFavoritesStore } from '../src/store/useFavoritesStore';
import React from 'react';
import { Alert, FlatList, StyleSheet, Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { createNavigationContainerRef, NavigationContainer } from '@react-navigation/native';
import { MainTabsNavigator } from '../src/navigation/MainTabsNavigator';
import type { MainTabParamList } from '../src/navigation/types';
import { CategoryScreen } from '../src/screens/CategoryScreen';
import { DiscoverScreen } from '../src/screens/DiscoverScreen';
import { recipeRepository } from '../src/repositories/recipeRepository';
import { useAuthStore } from '../src/store/useAuthStore';
import { useRecipesStore } from '../src/store/useRecipesStore';
import { RECIPE_CATEGORIES, type RecipeDraft } from '../src/types/recipe';
import { ThemeProvider } from '../src/theme/ThemeContext';
import { themes } from '../src/theme';
import { storage, zustandStorage } from '../src/store/storage';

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
jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('react-native-file-access', () => ({
  Dirs: { DocumentDir: '/documents' },
  FileSystem: { isDir: jest.fn(), mkdir: jest.fn(), exists: jest.fn(), cp: jest.fn(), unlink: jest.fn() },
}));
jest.mock('react-native-image-picker', () => ({ launchImageLibrary: jest.fn() }));
jest.mock('react-native-vision-camera', () => ({
  Camera: () => null, useCameraDevice: () => undefined,
  useCameraPermission: () => ({ hasPermission: false, canRequestPermission: false }),
  usePhotoOutput: () => ({}),
}));

let bundledRecipes: Recipe[];
beforeAll(async () => { bundledRecipes = await loadTestCatalogue(); });

const draft: RecipeDraft = {
  title: 'My lunch soup', description: 'A soup.', category: 'lunch', difficulty: 'easy',
  prepTimeMinutes: 10, cookTimeMinutes: 15, servings: 2,
  ingredients: [{ name: 'Tomato', quantity: 2, unit: 'pieces' }],
  instructions: ['Simmer.'], tags: [], image: null,
};

let renderer: ReactTestRenderer;
const navigation = createNavigationContainerRef<MainTabParamList>();

function hasText(text: string): boolean {
  return renderer.root.findAllByType(Text).some(node => node.props.children === text);
}

function pressLabel(label: string): void {
  const nodes = renderer.root.findAll(node =>
    node.props.accessibilityLabel === label && typeof node.props.onPress === 'function',
  );
  const button = nodes[nodes.length - 1];
  if (!button) throw new Error(`Button not found: ${label}`);
  button.props.onPress();
}

function pressText(text: string): void {
  const nodes = renderer.root.findAllByType(Text).filter(node => node.props.children === text);
  let parent = nodes[nodes.length - 1]?.parent;
  while (parent && typeof parent.props.onPress !== 'function') parent = parent.parent;
  if (!parent) throw new Error(`Button not found: ${text}`);
  parent.props.onPress();
}

function search(query: string): void {
  const field = renderer.root.findAll(node =>
    node.props.accessibilityLabel === 'Search recipes by title or ingredient' && typeof node.props.onChangeText === 'function',
  )[0];
  if (!field) throw new Error('Search input not found.');
  field.props.onChangeText(query);
}

function listData(): readonly { id: string }[] {
  const list = renderer.root.findAll(node => Array.isArray(node.props.data) && typeof node.props.renderItem === 'function')[0];
  if (!list) throw new Error('Recipe list not found.');
  return list.props.data as readonly { id: string }[];
}

beforeEach(() => {
  useRecipesStore.setState({ recipesByUser: {}, catalogue: [], catalogueStatus: 'idle', catalogueError: null });
  useFavoritesStore.setState({ favoritesByUser: {} });
  useAuthStore.setState({ currentUserId: 'alice' });
  jest.spyOn(recipeRepository, 'getAll').mockResolvedValue([...bundledRecipes]);
  jest.spyOn(recipeRepository, 'getByCategory').mockImplementation(async category =>
    bundledRecipes.filter(recipe => recipe.category === category),
  );
  jest.spyOn(recipeRepository, 'getById').mockImplementation(async id => {
    const recipe = bundledRecipes.find(item => item.id === id);
    if (!recipe) throw new Error('Missing bundled recipe');
    return recipe;
  });
});

afterEach(async () => {
  await act(async () => { renderer?.unmount(); });
  jest.useRealTimers();
  jest.restoreAllMocks();
  useRecipesStore.setState({ recipesByUser: {} });
  useFavoritesStore.setState({ favoritesByUser: {} });
  useAuthStore.setState({ currentUserId: null });
});

it('shows bundled and active-user recipes, isolates accounts, and toggles favorites in Discover', async () => {
  jest.useFakeTimers();
  useRecipesStore.getState().createRecipe(draft);
  useAuthStore.setState({ currentUserId: 'bob' });
  useRecipesStore.getState().createRecipe({ ...draft, title: 'Bob soup' });
  useAuthStore.setState({ currentUserId: 'alice' });
  const select = jest.fn();
  await act(async () => { renderer = create(<DiscoverScreen onSelectRecipe={select} />); });
  const bundled = bundledRecipes[0];
  if (!bundled) throw new Error('Expected bundled recipes.');
  expect(hasText(bundled.title)).toBe(true);
  await act(async () => { search('MY LUNCH SOUP'); });
  await act(async () => { jest.advanceTimersByTime(400); });
  expect(hasText(draft.title)).toBe(true);
  expect(hasText('Bob soup')).toBe(false);
  await act(async () => { pressLabel(`Add ${draft.title} to favorites`); });
  expect(useFavoritesStore.getState().favoritesByUser.alice).toHaveLength(1);
  expect(hasText('★ Favorite')).toBe(true);
  await act(async () => { useAuthStore.setState({ currentUserId: 'bob' }); search('Bob soup'); });
  await act(async () => { jest.advanceTimersByTime(400); });
  expect(hasText(draft.title)).toBe(false);
  expect(hasText('Bob soup')).toBe(true);
  expect(useFavoritesStore.getState().favoritesByUser.bob).toBeUndefined();
});

it('filters category results and updates favorites', async () => {
  const lunch = useRecipesStore.getState().createRecipe(draft);
  useRecipesStore.getState().createRecipe({ ...draft, title: 'Dinner soup', category: 'dinner' });
  useAuthStore.setState({ currentUserId: 'bob' });
  useRecipesStore.getState().createRecipe({ ...draft, title: 'Bob lunch' });
  useAuthStore.setState({ currentUserId: 'alice' });
  const select = jest.fn();
  await act(async () => { renderer = create(<CategoryScreen category="lunch" onSelectRecipe={select} />); });
  expect(recipeRepository.getAll).toHaveBeenCalledTimes(1);
  expect(recipeRepository.getByCategory).not.toHaveBeenCalled();
  expect(hasText(lunch.title)).toBe(true);
  expect(hasText('Dinner soup')).toBe(false);
  expect(hasText('Bob lunch')).toBe(false);
  const bundled = bundledRecipes.find(recipe => recipe.category === 'lunch');
  if (!bundled) throw new Error('Expected a bundled lunch.');
  expect(hasText(bundled.title)).toBe(true);
  await act(async () => { pressLabel(`Add ${lunch.title} to favorites`); });
  expect(useFavoritesStore.getState().favoritesByUser.alice).toEqual([lunch.id]);
  await act(async () => { pressText(lunch.title); });
  expect(select).toHaveBeenCalledWith(lunch.id);
});

it('shows a favorite write error and permits retry without losing the previous state', async () => {
  const recipe = useRecipesStore.getState().createRecipe(draft);
  await act(async () => { renderer = create(<CategoryScreen category="lunch" />); });
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest.spyOn(zustandStorage, 'setItem').mockImplementationOnce(() => {
    throw new Error('Storage unavailable');
  });
  await act(async () => { pressLabel(`Add ${recipe.title} to favorites`); });
  expect(alert).toHaveBeenCalledWith('Favorite not updated', expect.stringContaining('Please try again'));
  expect(useFavoritesStore.getState().favoritesByUser.alice).toBeUndefined();
  await act(async () => { pressLabel(`Add ${recipe.title} to favorites`); });
  expect(useFavoritesStore.getState().favoritesByUser.alice).toEqual([recipe.id]);
});

it('passes the selected Discover recipe ID to the detail navigation callback', async () => {
  jest.useFakeTimers();
  const recipe = useRecipesStore.getState().createRecipe(draft);
  const select = jest.fn();
  await act(async () => { renderer = create(<DiscoverScreen onSelectRecipe={select} />); });
  await act(async () => { search(draft.title); });
  await act(async () => { jest.advanceTimersByTime(400); });
  await act(async () => { pressText(recipe.title); });
  expect(select).toHaveBeenCalledWith(recipe.id);
});

it('rerolls using only bundled and current-user recipes', async () => {
  useAuthStore.setState({ currentUserId: 'alice-reroll' });
  const alice = useRecipesStore.getState().createRecipe(draft);
  useAuthStore.setState({ currentUserId: 'bob-reroll' });
  const bob = useRecipesStore.getState().createRecipe({ ...draft, title: 'Bob soup' });
  useAuthStore.setState({ currentUserId: 'alice-reroll' });
  const random = jest.spyOn(recipeRepository, 'getRandom').mockImplementation(async candidates => {
    const result = candidates?.[0];
    if (!result) throw new Error('No candidates');
    return result;
  });
  await act(async () => { renderer = create(<DiscoverScreen />); });
  random.mockClear();
  await act(async () => { pressLabel('Reroll daily recipe'); });
  const aliceCandidates = random.mock.calls[0]?.[0];
  expect(aliceCandidates?.some(recipe => recipe.id === bob.id)).toBe(false);
  expect(aliceCandidates?.every(recipe => recipe.id === alice.id || bundledRecipes.some(item => item.id === recipe.id))).toBe(true);
  await act(async () => { useAuthStore.setState({ currentUserId: 'bob-reroll' }); });
  random.mockClear();
  await act(async () => { pressLabel('Reroll daily recipe'); });
  const bobCandidates = random.mock.calls[0]?.[0];
  expect(bobCandidates?.some(recipe => recipe.id === alice.id)).toBe(false);
  expect(bobCandidates?.every(recipe => recipe.id === bob.id || bundledRecipes.some(item => item.id === recipe.id))).toBe(true);
});

it('loads a bundled recipe in Details and toggles its favorite for the active user', async () => {
  const recipe = bundledRecipes[0];
  if (!recipe) throw new Error('Expected a bundled recipe.');
  await act(async () => {
    renderer = create(<NavigationContainer ref={navigation}><MainTabsNavigator /></NavigationContainer>);
  });
  await act(async () => {
    navigation.navigate('DiscoverTab', { screen: 'RecipeDetails', params: { recipeId: recipe.id } });
  });
  expect(recipeRepository.getById).not.toHaveBeenCalled();
  expect(hasText(recipe.title)).toBe(true);
  await act(async () => { pressText('Add to favorites'); });
  expect(useFavoritesStore.getState().favoritesByUser.alice).toEqual([recipe.id]);
  await act(async () => { pressText('Remove from favorites'); });
  expect(useFavoritesStore.getState().favoritesByUser.alice).toEqual([]);
});

it('shows recipe details to guests without personal actions', async () => {
  const recipe = bundledRecipes[0];
  if (!recipe) throw new Error('Expected a bundled recipe.');
  await act(async () => {
    renderer = create(
      <NavigationContainer ref={navigation}>
        <MainTabsNavigator isGuest />
      </NavigationContainer>,
    );
  });
  await act(async () => {
    navigation.navigate('DiscoverTab', { screen: 'RecipeDetails', params: { recipeId: recipe.id } });
  });

  expect(hasText(recipe.title)).toBe(true);
  expect(hasText('Ingredients')).toBe(true);
  expect(hasText('Preparation')).toBe(true);
  expect(hasText('Add to favorites')).toBe(false);
  expect(hasText('Add ingredients to shopping list')).toBe(false);
});

it('debounces ingredient search without requesting the catalogue on each keystroke', async () => {
  jest.useFakeTimers();
  const recipe = useRecipesStore.getState().createRecipe(draft);
  await act(async () => { renderer = create(<DiscoverScreen />); });
  const initialCount = listData().length;
  await act(async () => { search('tom'); });
  await act(async () => { jest.advanceTimersByTime(399); });
  expect(listData()).toHaveLength(initialCount);
  await act(async () => { search('TOMATO'); });
  await act(async () => { jest.advanceTimersByTime(399); });
  expect(listData()).toHaveLength(initialCount);
  await act(async () => { jest.advanceTimersByTime(1); });
  expect(listData().some(item => item.id === recipe.id)).toBe(true);
  expect(listData().length).toBeLessThan(initialCount);
  expect(recipeRepository.getAll).toHaveBeenCalledTimes(1);
});

it('combines filter controls with search and clears filters without clearing the query', async () => {
  jest.useFakeTimers();
  const recipe = useRecipesStore.getState().createRecipe(draft);
  await act(async () => { renderer = create(<DiscoverScreen />); });
  await act(async () => { search('tomato'); pressLabel('Toggle recipe filters'); });
  await act(async () => { jest.advanceTimersByTime(400); });
  await act(async () => {
    pressLabel('Difficulty easy');
    pressLabel('Maximum preparation time 15 minutes');
    pressLabel('Maximum cooking time 15 minutes');
  });
  expect(listData().some(item => item.id === recipe.id)).toBe(true);
  await act(async () => { pressLabel('Difficulty hard'); });
  expect(listData().some(item => item.id === recipe.id)).toBe(false);
  await act(async () => { pressText('Clear filters'); });
  expect(listData().some(item => item.id === recipe.id)).toBe(true);
});

it('opens user details, toggles favorites there, and handles a deleted recipe', async () => {
  const recipe = useRecipesStore.getState().createRecipe(draft);
  await act(async () => {
    renderer = create(<NavigationContainer ref={navigation}><MainTabsNavigator /></NavigationContainer>);
  });
  await act(async () => {
    navigation.navigate('DiscoverTab', { screen: 'RecipeDetails', params: { recipeId: recipe.id } });
  });
  expect(hasText(recipe.title)).toBe(true);
  expect(hasText('Ingredients')).toBe(true);
  expect(hasText('Preparation')).toBe(true);
  expect(hasText('Simmer.')).toBe(true);
  await act(async () => { pressText('Add to favorites'); });
  expect(useFavoritesStore.getState().favoritesByUser.alice).toEqual([recipe.id]);
  await act(async () => { useRecipesStore.getState().deleteRecipe(recipe.id); });
  expect(hasText('This recipe could not be found.')).toBe(true);
  expect(hasText(recipe.title)).toBe(false);
});

it('shows a catalogue error and retries from Discover', async () => {
  jest.mocked(recipeRepository.getAll).mockRejectedValueOnce(new Error('Unavailable'));
  await act(async () => { renderer = create(<DiscoverScreen />); });
  expect(hasText('We couldn’t load recipes. Please try again.')).toBe(true);
  await act(async () => { pressText('Try again'); });
  expect(recipeRepository.getAll).toHaveBeenCalledTimes(2);
  expect(hasText(bundledRecipes[0]?.title ?? '')).toBe(true);
});

it('renders all five categories in a non-scrolling two-column grid and navigates to the selected category', async () => {
  await act(async () => {
    renderer = create(<NavigationContainer ref={navigation}><MainTabsNavigator /></NavigationContainer>);
  });
  const grid = renderer.root.findAllByType(FlatList).find(list => list.props.numColumns === 2);
  expect(grid?.props.data).toEqual(RECIPE_CATEGORIES);
  expect(grid?.props.scrollEnabled).toBe(false);
  expect(grid?.props.keyExtractor('lunch')).toBe('lunch');
  for (const category of RECIPE_CATEGORIES) {
    expect(renderer.root.findAll(node => node.props.accessibilityLabel === `Browse ${category} recipes` && typeof node.props.onPress === 'function').length).toBeGreaterThan(0);
  }
  await act(async () => { pressLabel('Browse lunch recipes'); });
  expect(navigation.getCurrentRoute()?.name).toBe('Category');
  expect(navigation.getCurrentRoute()?.params).toMatchObject({ category: 'lunch' });
});

it('uses the active theme for category cards', async () => {
  storage.set('theme-mode', 'dark');
  try {
    await act(async () => { renderer = create(<ThemeProvider><DiscoverScreen onSelectCategory={jest.fn()} /></ThemeProvider>); });
    const card = renderer.root.findAll(node => node.props.accessibilityLabel === 'Browse lunch recipes' && typeof node.props.onPress === 'function').at(-1);
    expect(StyleSheet.flatten(card?.props.style)).toMatchObject({
      backgroundColor: themes.dark.surface, borderColor: themes.dark.border, width: '48%',
    });
  } finally {
    storage.remove('theme-mode');
  }
});
