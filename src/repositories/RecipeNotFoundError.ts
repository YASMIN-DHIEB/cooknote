export class RecipeNotFoundError extends Error {
  public readonly recipeId: string;

  public constructor(recipeId: string) {
    super(`Recipe with ID "${recipeId}" was not found.`);
    this.name = 'RecipeNotFoundError';
    this.recipeId = recipeId;
  }
}
