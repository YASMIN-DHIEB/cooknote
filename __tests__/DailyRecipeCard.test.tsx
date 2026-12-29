import React from 'react';
import { Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { DailyRecipeCard } from '../src/components/organisms/DailyRecipeCard';
import { recipeRepository } from '../src/repositories/recipeRepository';
import type { Recipe } from '../src/types/recipe';

jest.mock('react-native-mmkv', () => ({
  createMMKV: () => ({ getString: () => undefined, set: jest.fn(), remove: jest.fn() }),
}));
jest.mock('../src/components/atoms/RecipeImage', () => ({ RecipeImage: () => null }));

const first: Recipe = {
  id: 'a', title: 'Soup', description: 'Soup', category: 'lunch', difficulty: 'easy',
  prepTimeMinutes: 5, cookTimeMinutes: 10, servings: 2,
  ingredients: [{ name: 'Tomato', quantity: 1, unit: 'piece' }],
  instructions: ['Simmer.'], tags: [], image: null,
};
const second = { ...first, id: 'b', title: 'Salad' };
const privateRecipe = { ...first, id: 'private', title: 'Private soup' };
const day = new Date(2026, 5, 10);
let renderer: ReactTestRenderer;

function mount(recipes: readonly Recipe[], userId: string, date = day) {
  renderer = create(<DailyRecipeCard recipes={recipes} day={date} userId={userId} />);
}
function press(label: string) {
  const button = renderer.root.findAll(node =>
    node.props.accessibilityLabel === label && typeof node.props.onPress === 'function',
  ).at(-1);
  if (!button) throw new Error(`Button missing: ${label}`);
  button.props.onPress();
}
function hasText(text: string) {
  return renderer.root.findAllByType(Text).some(node => node.props.children === text);
}
function deferredRecipe() {
  let resolve!: (recipe: Recipe) => void;
  const promise = new Promise<Recipe>(done => { resolve = done; });
  return { promise, resolve };
}

afterEach(() => {
  act(() => renderer?.unmount());
  jest.restoreAllMocks();
});

it('requests visible recipes once and reuses the result across renders and remounts', async () => {
  const random = jest.spyOn(recipeRepository, 'getRandom').mockResolvedValue(first);
  await act(async () => { mount([first, second], 'cache'); });
  expect(random).toHaveBeenCalledWith([first, second]);
  expect(hasText(first.title)).toBe(true);
  await act(async () => {
    renderer.update(<DailyRecipeCard recipes={[first, second]} day={new Date(day)} userId="cache" />);
  });
  act(() => renderer.unmount());
  await act(async () => { mount([first, second], 'cache'); });
  expect(hasText(first.title)).toBe(true);
  expect(random).toHaveBeenCalledTimes(1);
});

it('coalesces an initial request across a remount while it is pending', async () => {
  const pending = deferredRecipe();
  const random = jest.spyOn(recipeRepository, 'getRandom').mockReturnValue(pending.promise);
  await act(async () => { mount([first], 'pending'); });
  act(() => renderer.unmount());
  await act(async () => { mount([first], 'pending'); });
  await act(async () => { pending.resolve(first); await pending.promise; });
  expect(random).toHaveBeenCalledTimes(1);
  expect(hasText(first.title)).toBe(true);
});

it('retries initial failures without changing the catalogue', async () => {
  const random = jest.spyOn(recipeRepository, 'getRandom')
    .mockRejectedValueOnce(new Error('failed')).mockResolvedValueOnce(second);
  await act(async () => { mount([first, second], 'retry'); });
  expect(hasText('Couldn’t load the daily recipe.')).toBe(true);
  await act(async () => { press('Retry daily recipe'); });
  expect(hasText(second.title)).toBe(true);
  expect(random).toHaveBeenCalledTimes(2);
  expect(random).toHaveBeenLastCalledWith([first, second]);
});

it('ignores a late result from a previous account and rejects invisible results', async () => {
  const old = deferredRecipe();
  jest.spyOn(recipeRepository, 'getRandom')
    .mockReturnValueOnce(old.promise).mockResolvedValueOnce(second);
  await act(async () => { mount([first, privateRecipe], 'alice'); });
  await act(async () => {
    renderer.update(<DailyRecipeCard recipes={[second]} day={day} userId="bob" />);
  });
  await act(async () => { old.resolve(privateRecipe); await old.promise; });
  expect(hasText(second.title)).toBe(true);
  expect(hasText(privateRecipe.title)).toBe(false);
  jest.mocked(recipeRepository.getRandom).mockResolvedValueOnce(privateRecipe);
  await act(async () => {
    renderer.update(<DailyRecipeCard recipes={[first]} day={day} userId="invalid" />);
  });
  expect(hasText(privateRecipe.title)).toBe(false);
  expect(hasText('Couldn’t load the daily recipe.')).toBe(true);
});

it('selects again on a new local day and ignores the old day’s pending result', async () => {
  const old = deferredRecipe();
  const random = jest.spyOn(recipeRepository, 'getRandom')
    .mockReturnValueOnce(old.promise).mockResolvedValueOnce(second);
  await act(async () => { mount([first, second], 'day'); });
  await act(async () => {
    renderer.update(<DailyRecipeCard recipes={[first, second]} day={new Date(2026, 5, 11)} userId="day" />);
  });
  await act(async () => { old.resolve(first); await old.promise; });
  expect(random).toHaveBeenCalledTimes(2);
  expect(hasText(second.title)).toBe(true);
  expect(hasText(first.title)).toBe(false);
});

it('rerolls without repeating and preserves the current choice on failure', async () => {
  const random = jest.spyOn(recipeRepository, 'getRandom')
    .mockResolvedValueOnce(first).mockRejectedValueOnce(new Error('failed')).mockResolvedValueOnce(second);
  await act(async () => { mount([first, second], 'reroll'); });
  await act(async () => { press('Reroll daily recipe'); });
  expect(hasText(first.title)).toBe(true);
  expect(hasText('Couldn’t load another recipe. Try again.')).toBe(true);
  await act(async () => { press('Reroll daily recipe'); });
  expect(random).toHaveBeenLastCalledWith([second]);
  expect(hasText(second.title)).toBe(true);
  expect(hasText(first.title)).toBe(false);
});

it('handles one recipe and an empty catalogue', async () => {
  const random = jest.spyOn(recipeRepository, 'getRandom').mockResolvedValue(first);
  await act(async () => { mount([], 'single'); });
  expect(random).not.toHaveBeenCalled();
  await act(async () => {
    renderer.update(<DailyRecipeCard recipes={[first]} day={day} userId="single" />);
  });
  await act(async () => { press('Reroll daily recipe'); });
  expect(random).toHaveBeenLastCalledWith([first]);
  expect(hasText(first.title)).toBe(true);
});
