import {
  createRecipeRepository,
  RecipeNotFoundError,
  RecipeRepositoryFailureError,
} from '../src/repositories/recipeRepository';
import type { Recipe } from '../src/types/recipe';
import { RECIPE_CATEGORIES } from '../src/types/recipe';
import { isRecipe } from '../src/utils/isRecipe';

const noDelay = jest.fn(async (_minimumMs: number, _maximumMs: number) => undefined);

function makeRepository() {
  return createRecipeRepository({ failureProbability: 0, delay: noDelay });
}

describe('isRecipe', () => {
  const validRecipe: Recipe = {
    id: 'sample-recipe',
    title: 'Sample recipe',
    description: 'A recipe used to check the runtime guard.',
    category: 'snack',
    difficulty: 'easy',
    prepTimeMinutes: 5,
    cookTimeMinutes: 0,
    servings: 1,
    ingredients: [{ name: 'water', quantity: 1, unit: 'cup' }],
    instructions: ['Pour the water into a cup.'],
    tags: ['simple'],
    image: null,
  };

  it('accepts a valid recipe', () => {
    expect(isRecipe(validRecipe)).toBe(true);
  });

  it.each([null, [], {}, { ...validRecipe, category: 'supper' }, { ...validRecipe, image: 'https://example.com/meal.png' }, { ...validRecipe, image: '//example.com/meal.png' }, { ...validRecipe, ingredients: [{ name: 'salt', quantity: Number.NaN, unit: 'g' }] }])(
    'rejects invalid recipe data',
    (value) => {
      expect(isRecipe(value)).toBe(false);
    },
  );
});

describe('recipeRepository', () => {
  beforeEach(() => noDelay.mockClear());

  it('returns at least 20 valid local recipes across at least five categories', async () => {
    const recipes = await makeRepository().getAll();
    const categories = new Set(recipes.map((recipe) => recipe.category));

    expect(recipes.length).toBeGreaterThanOrEqual(20);
    expect(categories.size).toBeGreaterThanOrEqual(5);
    expect(recipes.every(isRecipe)).toBe(true);
    expect(noDelay).toHaveBeenCalledWith(300, 800);
  });

  it('gets a recipe by ID and throws RecipeNotFoundError for a missing ID', async () => {
    const repository = makeRepository();
    const recipe = await repository.getById('breakfast-shakshuka');

    expect(recipe.title).toBe('Tunisian Shakshuka');
    await expect(repository.getById('missing-recipe')).rejects.toBeInstanceOf(RecipeNotFoundError);
  });

  it('returns only recipes in the requested category', async () => {
    const recipes = await makeRepository().getByCategory('dessert');

    expect(recipes.length).toBeGreaterThan(0);
    expect(recipes.every((recipe) => recipe.category === 'dessert')).toBe(true);
  });

  it('searches titles and ingredient names without case sensitivity', async () => {
    const titleMatches = await makeRepository().search('SHAKSHUKA');
    const ingredientMatches = await makeRepository().search('cinnamon');

    expect(titleMatches.map((recipe) => recipe.id)).toContain('breakfast-shakshuka');
    expect(ingredientMatches.map((recipe) => recipe.id)).toContain('breakfast-oatmeal-banana');
  });

  it('returns all recipes for a blank search query', async () => {
    const repository = makeRepository();

    expect(await repository.search('  ')).toHaveLength((await repository.getAll()).length);
  });

  it('returns a deterministic recipe when the random source is injected', async () => {
    const repository = createRecipeRepository({
      failureProbability: 0,
      delay: noDelay,
      random: () => 0,
    });

    await expect(repository.getRandom()).resolves.toMatchObject({ id: 'breakfast-shakshuka' });
  });

  it('selects only from supplied candidates and rejects an empty selection', async () => {
    const repository = createRecipeRepository({ failureProbability: 0, delay: noDelay, random: () => 0 });
    const recipes = await repository.getAll();
    const candidate = recipes[1];
    if (!candidate) throw new Error('Expected a second recipe.');
    await expect(repository.getRandom([candidate])).resolves.toBe(candidate);
    await expect(repository.getRandom([])).rejects.toThrow('catalogue is empty');
  });

  it('simulates a failure when the injected probability and random source select failure', async () => {
    const repository = createRecipeRepository({
      failureProbability: 1 / 3,
      delay: noDelay,
      random: () => 0.2,
    });

    await expect(repository.getAll()).rejects.toBeInstanceOf(RecipeRepositoryFailureError);
  });

  it('can disable simulated failures for deterministic use', async () => {
    const repository = createRecipeRepository({
      failureProbability: 0,
      delay: noDelay,
      random: () => 0,
    });

    await expect(repository.getAll()).resolves.toHaveLength(21);
  });

  it('rejects an invalid failure probability', () => {
    expect(() => createRecipeRepository({ failureProbability: 1.1 })).toThrow(RangeError);
  });

  it('covers all declared categories in the bundled dataset', async () => {
    const recipes = await makeRepository().getAll();

    expect(new Set(recipes.map((recipe) => recipe.category))).toEqual(new Set(RECIPE_CATEGORIES));
  });
});
