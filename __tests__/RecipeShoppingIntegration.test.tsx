import React from 'react';
import { Alert, Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { RecipeDetailsScreen } from '../src/screens/RecipeDetailsScreen';
import { useAuthStore } from '../src/store/useAuthStore';
import { zustandStorage } from '../src/store/storage';
import { selectShoppingItems, useShoppingStore } from '../src/store/useShoppingStore';
import type { Recipe } from '../src/types/recipe';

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
jest.mock('react-native-file-access', () => ({ Dirs: { DocumentDir: '/documents' }, FileSystem: {} }));

const recipe: Recipe = {
  id: 'soup', title: 'Tomato soup', description: 'A warm soup.', category: 'lunch',
  difficulty: 'easy', prepTimeMinutes: 10, cookTimeMinutes: 20, servings: 2,
  ingredients: [{ name: 'Tomato', quantity: 3, unit: 'pieces' }, { name: 'Salt', quantity: 1, unit: 'tsp' }],
  instructions: ['Simmer.'], tags: [], image: null,
};

let renderer: ReactTestRenderer;
const itemsOf = (id: string) => selectShoppingItems(id)(useShoppingStore.getState());

function addIngredients(): void {
  const text = renderer.root.findAllByType(Text).find(node => node.props.children === 'Add ingredients to shopping list');
  let button = text?.parent;
  while (button && typeof button.props.onPress !== 'function') button = button.parent;
  if (!button) throw new Error('Shopping action not found.');
  button.props.onPress();
}

beforeEach(async () => {
  useShoppingStore.setState({ itemsByUser: {} });
  useAuthStore.setState({ currentUserId: 'alice' });
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await act(async () => { renderer = create(<RecipeDetailsScreen recipeId={recipe.id} recipe={recipe} />); });
});

afterEach(async () => {
  await act(async () => { renderer.unmount(); });
  jest.restoreAllMocks();
  useShoppingStore.setState({ itemsByUser: {} });
  useAuthStore.setState({ currentUserId: null });
});

it('adds the selected recipe ingredients to the signed-in user and confirms success', async () => {
  await act(async () => { addIngredients(); });
  expect(itemsOf('alice')).toEqual(recipe.ingredients.map((ingredient, index) => ({
    ...ingredient, id: `soup-${index}`, recipeId: 'soup', recipeTitle: 'Tomato soup', checked: false,
  })));
  expect(itemsOf('bob')).toEqual([]);
  expect(Alert.alert).toHaveBeenCalledWith('Ingredients added', expect.any(String));
});

it('scales displayed quantities without changing the recipe or shopping quantities', async () => {
  const option = renderer.root.findAll(node =>
    node.props.accessibilityLabel === '3 people' && typeof node.props.onPress === 'function',
  ).at(-1);
  if (!option) throw new Error('Serving option not found.');
  await act(async () => { option.props.onPress(); });
  expect(renderer.root.findAll(node =>
    node.props.accessibilityLabel === '3 people' && node.props.accessibilityState?.selected === true,
  ).length).toBeGreaterThan(0);
  const text = renderer.root.findAllByType(Text).map(node => node.props.children);
  expect(text).toContainEqual([4.5, ' ', 'pieces', ' ', 'Tomato']);
  expect(text).toContainEqual([1.5, ' ', 'tsp', ' ', 'Salt']);
  expect(recipe.servings).toBe(2);
  expect(recipe.ingredients[0]?.quantity).toBe(3);
  await act(async () => { addIngredients(); });
  expect(itemsOf('alice')[0]?.quantity).toBe(3);
});

it('requires confirmation before replacing existing items and preserves them on cancel', async () => {
  await act(async () => { addIngredients(); });
  useShoppingStore.getState().updateItem('soup-0', { quantity: 7 });
  useShoppingStore.getState().toggleItem('soup-0');
  await act(async () => { addIngredients(); });
  const alert = jest.mocked(Alert.alert);
  const buttons = alert.mock.calls[alert.mock.calls.length - 1]?.[2];
  expect(buttons?.find(button => button.text === 'Cancel')).toBeDefined();
  expect(itemsOf('alice')[0]).toMatchObject({ quantity: 7, checked: true });
  const replace = buttons?.find(button => button.text === 'Replace');
  if (!replace?.onPress) throw new Error('Replace confirmation not found.');
  await act(async () => { replace.onPress?.(); });
  expect(itemsOf('alice')).toHaveLength(2);
  expect(itemsOf('alice')[0]).toMatchObject({ quantity: 3, checked: false });
});

it('does not apply a pending confirmation to a different account', async () => {
  await act(async () => { addIngredients(); });
  await act(async () => { addIngredients(); });
  const buttons = jest.mocked(Alert.alert).mock.calls[1]?.[2];
  const replace = buttons?.find(button => button.text === 'Replace');
  if (!replace?.onPress) throw new Error('Replace confirmation not found.');
  await act(async () => { useAuthStore.setState({ currentUserId: 'bob' }); replace.onPress?.(); });
  expect(itemsOf('bob')).toEqual([]);
  expect(itemsOf('alice')).toHaveLength(2);
  expect(Alert.alert).toHaveBeenLastCalledWith('Account changed', expect.any(String));
});

it('reports missing sessions and store errors', async () => {
  await act(async () => { useAuthStore.setState({ currentUserId: null }); addIngredients(); });
  expect(Alert.alert).toHaveBeenLastCalledWith('Sign in required', expect.any(String));
  await act(async () => { useAuthStore.setState({ currentUserId: 'alice' }); });
  jest.spyOn(useShoppingStore.getState(), 'addRecipeIngredients').mockImplementation(() => { throw new Error('Write failed'); });
  await act(async () => { addIngredients(); });
  expect(Alert.alert).toHaveBeenLastCalledWith('Could not update shopping list', expect.any(String));
  expect(itemsOf('alice')).toEqual([]);
});

it('does not report a successful addition when the MMKV write fails', async () => {
  jest.spyOn(zustandStorage, 'setItem').mockImplementationOnce(() => { throw new Error('Disk full'); });
  await act(async () => { addIngredients(); });
  expect(itemsOf('alice')).toEqual([]);
  expect(Alert.alert).toHaveBeenLastCalledWith('Could not update shopping list', expect.any(String));
  await act(async () => { addIngredients(); });
  expect(itemsOf('alice')).toHaveLength(2);
  expect(Alert.alert).toHaveBeenLastCalledWith('Ingredients added', expect.any(String));
});
