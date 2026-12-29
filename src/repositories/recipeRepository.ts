import recipeData from '../../assets/data/recipes.json';
import type { Category, Recipe } from '../types/recipe';
import { isRecipe } from '../utils/isRecipe';
import { RecipeNotFoundError } from './RecipeNotFoundError';

export { RecipeNotFoundError } from './RecipeNotFoundError';

const MIN_DELAY_MS = 300;
const MAX_DELAY_MS = 800;
const DEFAULT_FAILURE_PROBABILITY = 1 / 3;

export class RecipeRepositoryFailureError extends Error {
  public constructor() {
    super('The local recipe repository operation failed unexpectedly. Please try again.');
    this.name = 'RecipeRepositoryFailureError';
  }
}

export type RecipeRepository = {
  getAll: () => Promise<Recipe[]>;
  getById: (id: string) => Promise<Recipe>;
  getByCategory: (category: Category) => Promise<Recipe[]>;
  search: (query: string) => Promise<Recipe[]>;
  /** Select from the supplied visible candidates, or the bundled catalogue by default. */
  getRandom: (candidates?: readonly Recipe[]) => Promise<Recipe>;
};

export type RecipeRepositoryOptions = {
  /** Set to 0 to disable simulated failures, or 1 to fail every operation. */
  failureProbability?: number;
  /** Random source returning values in the half-open interval [0, 1). */
  random?: () => number;
  /** Override the simulated wait; the default waits a random 300–800 ms. */
  delay?: (minimumMs: number, maximumMs: number) => Promise<void>;
  /** Whether to simulate failures. Real repository errors are unaffected. */
  isFailureSimulationEnabled?: () => boolean;
};

function validateImportedRecipes(data: unknown): Recipe[] {
  if (!Array.isArray(data)) {
    throw new TypeError('The bundled recipe dataset must be an array.');
  }

  const recipes: Recipe[] = [];
  for (const value of data as unknown[]) {
    if (!isRecipe(value)) {
      throw new TypeError('The bundled recipe dataset contains an invalid recipe.');
    }
    recipes.push(value);
  }

  const ids = new Set<string>();
  for (const recipe of recipes) {
    if (ids.has(recipe.id)) {
      throw new TypeError(`The bundled recipe dataset contains duplicate ID "${recipe.id}".`);
    }
    ids.add(recipe.id);
  }

  return recipes;
}

const bundledRecipes = validateImportedRecipes(recipeData as unknown);

function defaultDelay(minimumMs: number, maximumMs: number): Promise<void> {
  const durationMs = minimumMs + Math.floor(Math.random() * (maximumMs - minimumMs + 1));
  return new Promise((resolve) => setTimeout(resolve, durationMs));
}

function checkedRandom(random: () => number): number {
  const value = random();
  if (!Number.isFinite(value) || value < 0 || value >= 1) {
    throw new RangeError('The repository random source must return a value in [0, 1).');
  }
  return value;
}

export function createRecipeRepository(
  options: RecipeRepositoryOptions = {},
): RecipeRepository {
  const failureProbability = options.failureProbability ?? DEFAULT_FAILURE_PROBABILITY;
  if (!Number.isFinite(failureProbability) || failureProbability < 0 || failureProbability > 1) {
    throw new RangeError('failureProbability must be a number between 0 and 1.');
  }

  const random = options.random ?? (() => Math.random());
  const delay = options.delay ?? defaultDelay;
  const isFailureSimulationEnabled = options.isFailureSimulationEnabled ?? (() => true);

  async function beforeOperation(): Promise<void> {
    await delay(MIN_DELAY_MS, MAX_DELAY_MS);
    if (isFailureSimulationEnabled() && failureProbability > 0 && checkedRandom(random) < failureProbability) {
      throw new RecipeRepositoryFailureError();
    }
  }

  return {
    async getAll(): Promise<Recipe[]> {
      await beforeOperation();
      return [...bundledRecipes];
    },

    async getById(id: string): Promise<Recipe> {
      await beforeOperation();
      const recipe = bundledRecipes.find((item) => item.id === id);
      if (recipe === undefined) {
        throw new RecipeNotFoundError(id);
      }
      return recipe;
    },

    async getByCategory(category: Category): Promise<Recipe[]> {
      await beforeOperation();
      return bundledRecipes.filter((recipe) => recipe.category === category);
    },

    async search(query: string): Promise<Recipe[]> {
      await beforeOperation();
      const normalizedQuery = query.trim().toLocaleLowerCase();
      if (normalizedQuery.length === 0) {
        return [...bundledRecipes];
      }

      return bundledRecipes.filter((recipe) => {
        const searchableText = [
          recipe.title,
          recipe.description,
          recipe.category,
          ...recipe.tags,
          ...recipe.ingredients.map((ingredient) => ingredient.name),
        ]
          .join(' ')
          .toLocaleLowerCase();
        return searchableText.includes(normalizedQuery);
      });
    },

    async getRandom(candidates = bundledRecipes): Promise<Recipe> {
      await beforeOperation();
      if (candidates.length === 0) {
        throw new Error('The recipe catalogue is empty.');
      }

      const index = Math.floor(checkedRandom(random) * candidates.length);
      const recipe = candidates[index];
      if (recipe === undefined) {
        throw new Error('Unable to select a recipe from the bundled dataset.');
      }
      return recipe;
    },
  };
}

let failureSimulationEnabled = () => true;

/** Connect the app preference without making the repository depend on UI or storage. */
export function bindRecipeFailureSimulationPreference(isEnabled: () => boolean): void {
  failureSimulationEnabled = isEnabled;
}

/** Default repository: local data, 300–800 ms delay, and a 1/3 failure chance when enabled. */
export const recipeRepository = createRecipeRepository({
  isFailureSimulationEnabled: () => failureSimulationEnabled(),
});
