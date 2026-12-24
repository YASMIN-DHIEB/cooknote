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

import React from 'react';
import { Text } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { ShoppingListScreen } from '../src/screens/ShoppingListScreen';
import { useAuthStore } from '../src/store/useAuthStore';
import { useShoppingStore } from '../src/store/useShoppingStore';

let renderer: ReactTestRenderer.ReactTestRenderer | undefined;

async function renderScreen() {
  await act(() => {
    renderer = ReactTestRenderer.create(<ShoppingListScreen />);
  });
  return renderer!.root;
}

async function press(
  root: ReactTestRenderer.ReactTestInstance,
  testID: string,
) {
  await act(() => {
    root
      .find(node => node.props.testID === testID && !!node.props.onPress)
      .props.onPress();
  });
}

const texts = (root: ReactTestRenderer.ReactTestInstance) =>
  root.findAllByType(Text).map(node => node.props.children);

describe('ShoppingListScreen', () => {
  beforeEach(async () => {
    await act(() => {
      useAuthStore.setState({ currentUserId: 'user-a' });
      useShoppingStore.setState({ itemsByUser: {} });
      useShoppingStore
        .getState()
        .addRecipeIngredients({ id: 'r-1', title: 'Tuna pasta' }, [
          { name: 'Pasta', quantity: 200, unit: 'g' },
          { name: 'Tuna', quantity: 1, unit: 'can' },
        ]);
    });
  });

  afterEach(async () => {
    await act(() => renderer?.unmount());
    renderer = undefined;
  });

  it('groups items by recipe and updates the counter', async () => {
    const root = await renderScreen();
    expect(texts(root)).toContain('Tuna pasta');

    await press(root, 'toggle-r-1-0');

    expect(texts(root)).toContain('1 / 2 items bought');
  });

  it('deletes one item, then the checked ones', async () => {
    const root = await renderScreen();

    await press(root, 'delete-r-1-1');
    await press(root, 'toggle-r-1-0');
    await press(root, 'remove-checked');

    expect(texts(root)).toContain('Your list is empty.');
  });

  it('opens the edit window and saves', async () => {
    const root = await renderScreen();

    await press(root, 'edit-r-1-0');
    await act(() => {
      root
        .find(
          node =>
            node.props.accessibilityLabel === 'Quantity' &&
            !!node.props.onChangeText,
        )
        .props.onChangeText('300');
    });
    await press(root, 'save-edit');

    expect(texts(root)).toContain('☐ Pasta – 300 g');
  });
});