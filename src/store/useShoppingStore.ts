import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { useShallow } from 'zustand/react/shallow';
import type { Ingredient } from '../types/recipe';
import type { ShoppingItem, ShoppingItemChanges } from '../types/shopping';
import { jsonStorage } from './storage';
import { useAuthStore } from './useAuthStore';

type ShoppingState = {
  itemsByUser: Record<string, ShoppingItem[]>;
};

type ShoppingActions = {
  addRecipeIngredients: (
    recipe: { id: string; title: string },
    ingredients: readonly Ingredient[],
  ) => void;
  updateItem: (id: string, changes: ShoppingItemChanges) => void;
  toggleItem: (id: string) => void;
  removeItem: (id: string) => void;
  removeChecked: () => void;
  clear: () => void;
};

const NO_ITEMS: ShoppingItem[] = [];

export const useShoppingStore = create<ShoppingState & ShoppingActions>()(
  persist(
    set => {
      const updateList = (
        change: (items: ShoppingItem[]) => ShoppingItem[],
      ) => {
        const userId = useAuthStore.getState().currentUserId;

        if (!userId) {
          return;
        }

        set(state => ({
          itemsByUser: {
            ...state.itemsByUser,
            [userId]: change(state.itemsByUser[userId] ?? NO_ITEMS),
          },
        }));
      };

      return {
        itemsByUser: {},

        addRecipeIngredients: (recipe, ingredients) =>
          updateList(items => [
            ...items.filter(item => item.recipeId !== recipe.id),
            ...ingredients.map((ingredient, index) => ({
              ...ingredient,
              id: `${recipe.id}-${index}`,
              recipeId: recipe.id,
              recipeTitle: recipe.title,
              checked: false,
            })),
          ]),

        updateItem: (id, changes) =>
          updateList(items =>
            items.map(item =>
              item.id === id ? { ...item, ...changes } : item,
            ),
          ),

        toggleItem: id =>
          updateList(items =>
            items.map(item =>
              item.id === id ? { ...item, checked: !item.checked } : item,
            ),
          ),

        removeItem: id =>
          updateList(items => items.filter(item => item.id !== id)),

        removeChecked: () =>
          updateList(items => items.filter(item => !item.checked)),

        clear: () => updateList(() => []),
      };
    },
    { name: 'shopping', version: 1, storage: jsonStorage },
  ),
);

export function selectShoppingItems(userId: string | null) {
  return (state: ShoppingState): ShoppingItem[] =>
    (userId ? state.itemsByUser[userId] : undefined) ?? NO_ITEMS;
}

export function selectProgress(items: readonly ShoppingItem[]) {
  return {
    bought: items.filter(item => item.checked).length,
    total: items.length,
  };
}

export function useShoppingItems(): ShoppingItem[] {
  const userId = useAuthStore(state => state.currentUserId);
  return useShoppingStore(selectShoppingItems(userId));
}

export function useShoppingProgress() {
  const userId = useAuthStore(state => state.currentUserId);

  return useShoppingStore(
    useShallow(state =>
      selectProgress(selectShoppingItems(userId)(state)),
    ),
  );
}