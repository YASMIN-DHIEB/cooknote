export const RECIPE_CATEGORIES = [
  'breakfast',
  'lunch',
  'dinner',
  'dessert',
  'snack',
] as const;

export type Category = (typeof RECIPE_CATEGORIES)[number];

export const RECIPE_DIFFICULTIES = ['easy', 'medium', 'hard'] as const;

export type Difficulty = (typeof RECIPE_DIFFICULTIES)[number];

export type Ingredient = {
  readonly name: string;
  readonly quantity: number;
  readonly unit: string;
};

export type Recipe = {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly category: Category;
  readonly difficulty: Difficulty;
  readonly prepTimeMinutes: number;
  readonly cookTimeMinutes: number;
  readonly servings: number;
  readonly ingredients: readonly Ingredient[];
  readonly instructions: readonly string[];
  readonly tags: readonly string[];
  /** A local asset path, or null when this recipe has no bundled image. */
  readonly image: string | null;
};

/** The fields collected by the recipe form before a repository assigns an ID. */
export type RecipeDraft = Omit<Recipe, 'id'>;
