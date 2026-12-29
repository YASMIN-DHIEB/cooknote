import React from 'react';
import { Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { MyRecipesScreen } from '../src/screens/MyRecipesScreen';
import { useAuthStore } from '../src/store/useAuthStore';
import { useFavoritesStore, useFavoriteRecipes } from '../src/store/useFavoritesStore';
import { useRecipesStore, useUserRecipes } from '../src/store/useRecipesStore';
import type { Recipe } from '../src/types/recipe';

jest.mock('react-native-mmkv', () => ({
  createMMKV: () => ({ getString: () => undefined, set: jest.fn(), remove: jest.fn() }),
}));
jest.mock('react-native-quick-crypto', () => require('crypto'));
jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../src/services/recipeImageService', () => ({
  resolveRecipeImageUri: () => null,
}));

function recipe(id: string, title: string): Recipe {
  return {
    id, title, description: 'A recipe', category: 'lunch', difficulty: 'easy',
    prepTimeMinutes: 10, cookTimeMinutes: 15, servings: 2,
    ingredients: [{ name: 'Tomato', quantity: 2, unit: 'pieces' }],
    instructions: ['Chop.'], tags: [], image: null,
  };
}

const favorite = recipe('favorite', 'Favorite soup');
const created = recipe('created', 'Personal soup');
const other = recipe('other', 'Other account soup');
let tree: ReactTestRenderer;

function texts() {
  return tree.root.findAllByType(Text).map(node => node.props.children);
}

function tab(label: string) {
  const match = tree.root.findAll(node =>
    node.props.accessibilityRole === 'tab' &&
    node.props.accessibilityLabel === label && typeof node.props.onPress === 'function',
  ).at(-1);
  if (!match) throw new Error(`Tab not found: ${label}`);
  return match;
}

function pressText(label: string): void {
  let node = tree.root.findAllByType(Text).find(item => item.props.children === label)?.parent;
  while (node && typeof node.props.onPress !== 'function') node = node.parent;
  if (!node) throw new Error(`Button not found: ${label}`);
  node.props.onPress();
}

afterEach(() => {
  act(() => tree.unmount());
  useAuthStore.setState({ currentUserId: null });
  useRecipesStore.setState({ recipesByUser: {}, catalogue: [] });
  useFavoritesStore.setState({ favoritesByUser: {} });
});

it('switches collections, selects the right recipe and keeps creation available', () => {
  const onCreate = jest.fn();
  const onSelectRecipe = jest.fn();
  act(() => {
    tree = create(<MyRecipesScreen favoriteRecipes={[favorite]} createdRecipes={[created]}
      onCreate={onCreate} onSelectRecipe={onSelectRecipe} />);
  });
  expect(tab('Favorites').props.accessibilityState.selected).toBe(true);
  expect(tab('Created by me').props.accessibilityState.selected).toBe(false);
  expect(texts()).toContain(favorite.title);
  expect(texts()).not.toContain(created.title);
  act(() => { pressText('Create recipe'); pressText(favorite.title); });
  act(() => { tab('Created by me').props.onPress(); });
  expect(texts()).toContain(created.title);
  expect(texts()).not.toContain(favorite.title);
  expect(tab('Created by me').props.accessibilityState.selected).toBe(true);
  act(() => { pressText('Create recipe'); pressText(created.title); });
  expect(onCreate).toHaveBeenCalledTimes(2);
  expect(onSelectRecipe.mock.calls).toEqual([[favorite.id], [created.id]]);
  act(() => { tab('Favorites').props.onPress(); });
  expect(texts()).toContain(favorite.title);
  expect(texts()).not.toContain(created.title);
});

it('shows the appropriate empty message for each segment', () => {
  act(() => { tree = create(<MyRecipesScreen favoriteRecipes={[]} createdRecipes={[]} />); });
  expect(texts()).toContain('You have not saved any favorite recipes yet.');
  act(() => { tab('Created by me').props.onPress(); });
  expect(texts()).toContain('You have not created any recipes yet.');
  expect(texts()).not.toContain('You have not saved any favorite recipes yet.');
});

function ScopedScreen() {
  const favoriteRecipes = useFavoriteRecipes();
  const createdRecipes = useUserRecipes();
  return <MyRecipesScreen favoriteRecipes={favoriteRecipes} createdRecipes={createdRecipes} />;
}

it('uses only the current account collections when the account changes', () => {
  useAuthStore.setState({ currentUserId: 'alice' });
  useRecipesStore.setState({ recipesByUser: { alice: [created], bob: [other] }, catalogue: [favorite] });
  useFavoritesStore.setState({ favoritesByUser: { alice: [favorite.id], bob: [other.id] } });
  act(() => { tree = create(<ScopedScreen />); });
  expect(texts()).toContain(favorite.title);
  expect(texts()).not.toContain(other.title);
  act(() => { tab('Created by me').props.onPress(); });
  expect(texts()).toContain(created.title);
  act(() => { useAuthStore.setState({ currentUserId: 'bob' }); });
  expect(texts()).toContain(other.title);
  expect(texts()).not.toContain(created.title);
  act(() => { tab('Favorites').props.onPress(); });
  expect(texts()).toContain(other.title);
  expect(texts()).not.toContain(favorite.title);
  act(() => { useAuthStore.setState({ currentUserId: null }); });
  expect(texts()).toContain('You have not saved any favorite recipes yet.');
  expect(texts()).not.toContain(other.title);
});
