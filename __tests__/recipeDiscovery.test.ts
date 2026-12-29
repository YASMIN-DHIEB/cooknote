import { EMPTY_DISCOVERY_FILTERS, filterDiscoveryRecipes } from '../src/utils/recipeDiscovery';
import type { Recipe } from '../src/types/recipe';

const base: Recipe = {
  id: 'a', title: 'Warm soup', description: 'Soup.', category: 'lunch', difficulty: 'easy',
  prepTimeMinutes: 10, cookTimeMinutes: 20, servings: 2,
  ingredients: [{ name: 'Tomato', quantity: 2, unit: 'pieces' }],
  instructions: ['Simmer.'], tags: [], image: null,
};
const salad: Recipe = {
  ...base, id: 'b', title: 'Green salad', difficulty: 'medium', prepTimeMinutes: 25,
  cookTimeMinutes: 0, ingredients: [{ name: 'Cucumber', quantity: 1, unit: 'piece' }],
};

it('matches titles and ingredient names without case sensitivity', () => {
  expect(filterDiscoveryRecipes([base, salad], ' SOUP ', EMPTY_DISCOVERY_FILTERS)).toEqual([base]);
  expect(filterDiscoveryRecipes([base, salad], 'TOMATO', EMPTY_DISCOVERY_FILTERS)).toEqual([base]);
  expect(filterDiscoveryRecipes([base, salad], 'cucumber', EMPTY_DISCOVERY_FILTERS)).toEqual([salad]);
});

it('combines search with difficulty and separate preparation and cooking limits', () => {
  const filters = { difficulty: 'easy' as const, maxPrepMinutes: 10, maxCookMinutes: 20 };
  expect(filterDiscoveryRecipes([base, salad], '', filters)).toEqual([base]);
  expect(filterDiscoveryRecipes([base, salad], 'tomato', filters)).toEqual([base]);
  expect(filterDiscoveryRecipes([base, salad], 'cucumber', filters)).toEqual([]);
  expect(filterDiscoveryRecipes([base], '', { ...filters, maxPrepMinutes: 9 })).toEqual([]);
  expect(filterDiscoveryRecipes([base], '', { ...filters, maxCookMinutes: 19 })).toEqual([]);
  expect(filterDiscoveryRecipes([base, salad], '', EMPTY_DISCOVERY_FILTERS)).toEqual([base, salad]);
});
