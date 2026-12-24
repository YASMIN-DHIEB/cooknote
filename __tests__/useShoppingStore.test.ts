jest.mock('react-native-mmkv', () => {
  const mockData = new Map<string, string>();

  return {
    createMMKV: () => ({
      getString: (key: string) => mockData.get(key),
      set: (key: string, value: string) => mockData.set(key, value),
      remove: (key: string) => mockData.delete(key),
    }),
  };
});

jest.mock('react-native-quick-crypto', () => require('crypto'));

import { useAuthStore } from '../src/store/useAuthStore';
import {
  selectProgress,
  selectShoppingItems,
  useShoppingStore,
} from '../src/store/useShoppingStore';

const recipe = { id: 'r-1', title: 'Tuna pasta' };

const ingredients = [
  { name: 'Pasta', quantity: 200, unit: 'g' },
  { name: 'Tuna', quantity: 1, unit: 'can' },
];

const itemsOf = (userId: string) =>
  selectShoppingItems(userId)(useShoppingStore.getState());

const add = () =>
  useShoppingStore.getState().addRecipeIngredients(recipe, ingredients);

describe('useShoppingStore', () => {
  beforeEach(() => {
    useShoppingStore.setState({ itemsByUser: {} });
    useAuthStore.setState({ currentUserId: 'user-a' });
  });

  it('adds a recipe without duplicating it', () => {
    add();
    add();

    expect(itemsOf('user-a')).toHaveLength(2);
  });

  it('edits, checks, counts and removes checked items', () => {
    add();

    useShoppingStore.getState().updateItem('r-1-0', { quantity: 300 });
    useShoppingStore.getState().toggleItem('r-1-0');

    expect(itemsOf('user-a')[0]).toMatchObject({
      quantity: 300,
      checked: true,
    });

    expect(selectProgress(itemsOf('user-a'))).toEqual({
      bought: 1,
      total: 2,
    });

    useShoppingStore.getState().removeChecked();

    expect(itemsOf('user-a').map(item => item.name)).toEqual(['Tuna']);
  });

  it('keeps each user list separate', () => {
    add();

    useAuthStore.setState({ currentUserId: 'user-b' });
    useShoppingStore.getState().clear();

    expect(itemsOf('user-a')).toHaveLength(2);
    expect(itemsOf('user-b')).toHaveLength(0);
  });

  it('changes nothing when nobody is logged in', () => {
    useAuthStore.setState({ currentUserId: null });
    add();

    expect(useShoppingStore.getState().itemsByUser).toEqual({});
  });
});