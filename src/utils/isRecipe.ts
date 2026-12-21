import {
  RECIPE_CATEGORIES,
  RECIPE_DIFFICULTIES,
  type Recipe,
} from '../types/recipe';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is readonly string[] {
  return Array.isArray(value) && value.every((item: unknown) => typeof item === 'string');
}

function isIngredient(value: unknown): value is Recipe['ingredients'][number] {
  return (
    isRecord(value) &&
    typeof value.name === 'string' &&
    typeof value.quantity === 'number' &&
    Number.isFinite(value.quantity) &&
    value.quantity >= 0 &&
    typeof value.unit === 'string'
  );
}

function isLocalImage(value: unknown): value is string | null {
  return (
    value === null ||
    (typeof value === 'string' &&
      value.length > 0 &&
      !value.startsWith('//') &&
      !/^[a-z][a-z\d+.-]*:/i.test(value))
  );
}

export function isRecipe(value: unknown): value is Recipe {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    typeof value.title === 'string' &&
    value.title.length > 0 &&
    typeof value.description === 'string' &&
    typeof value.category === 'string' &&
    RECIPE_CATEGORIES.some((category) => category === value.category) &&
    typeof value.difficulty === 'string' &&
    RECIPE_DIFFICULTIES.some((difficulty) => difficulty === value.difficulty) &&
    typeof value.prepTimeMinutes === 'number' &&
    Number.isFinite(value.prepTimeMinutes) &&
    value.prepTimeMinutes >= 0 &&
    typeof value.cookTimeMinutes === 'number' &&
    Number.isFinite(value.cookTimeMinutes) &&
    value.cookTimeMinutes >= 0 &&
    typeof value.servings === 'number' &&
    Number.isInteger(value.servings) &&
    value.servings > 0 &&
    Array.isArray(value.ingredients) &&
    value.ingredients.every(isIngredient) &&
    isStringArray(value.instructions) &&
    value.instructions.length > 0 &&
    isStringArray(value.tags) &&
    isLocalImage(value.image)
  );
}
