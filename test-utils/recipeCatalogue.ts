import { createRecipeRepository } from '../src/repositories/recipeRepository';

/** Load the same validated catalogue without simulated delays or failures in tests. */
export function loadTestCatalogue() {
  return createRecipeRepository({ failureProbability: 0, delay: async () => {} }).getAll();
}
