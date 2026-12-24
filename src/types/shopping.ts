import type { Ingredient } from './recipe';

export type ShoppingItem = Readonly<Ingredient> & {
  readonly id: string;
  readonly recipeId: string;
  readonly recipeTitle: string;
  readonly checked: boolean;
};

export type ShoppingItemChanges = Partial<Ingredient>;