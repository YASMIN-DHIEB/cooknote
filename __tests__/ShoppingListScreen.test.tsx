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
import { Alert, Text } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { ShoppingListScreen } from '../src/screens/ShoppingListScreen';
import { useAuthStore } from '../src/store/useAuthStore';
import { useShoppingStore } from '../src/store/useShoppingStore';
import { zustandStorage } from '../src/store/storage';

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
    jest.restoreAllMocks();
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

  it('adjusts the draft quantity without changing the list until saved', async () => {
    const root = await renderScreen();
    await press(root, 'edit-r-1-0');
    const increase = root.find(node => node.props.accessibilityLabel === 'Increase quantity' && !!node.props.onPress);
    const decrease = root.find(node => node.props.accessibilityLabel === 'Decrease quantity' && !!node.props.onPress);
    await act(() => { increase.props.onPress(); });
    expect(useShoppingStore.getState().itemsByUser['user-a']?.[0]?.quantity).toBe(200);
    await act(() => { decrease.props.onPress(); });
    await act(() => { increase.props.onPress(); });
    await press(root, 'save-edit');
    expect(texts(root)).toContain('☐ Pasta – 201 g');
  });

  it('restores items after failed writes and allows toggle and delete to be retried', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const root = await renderScreen();
    const before = useShoppingStore.getState().itemsByUser;
    const write = jest.spyOn(zustandStorage, 'setItem');
    write.mockImplementationOnce(() => { throw new Error('Disk full'); });
    await press(root, 'toggle-r-1-0');
    expect(useShoppingStore.getState().itemsByUser).toBe(before);
    expect(alert).toHaveBeenCalledWith('Shopping list not updated', expect.any(String));
    await press(root, 'toggle-r-1-0');
    expect(texts(root)).toContain('1 / 2 items bought');
    write.mockImplementationOnce(() => { throw new Error('Disk full'); });
    await press(root, 'delete-r-1-1');
    expect(useShoppingStore.getState().itemsByUser['user-a']).toHaveLength(2);
    await press(root, 'delete-r-1-1');
    expect(useShoppingStore.getState().itemsByUser['user-a']).toHaveLength(1);
  });

  it('keeps edited input open after a failed write and saves on retry', async () => {
    const root = await renderScreen();
    await press(root, 'edit-r-1-0');
    await act(() => {
      root.find(node => node.props.accessibilityLabel === 'Quantity' && !!node.props.onChangeText)
        .props.onChangeText('300');
    });
    jest.spyOn(zustandStorage, 'setItem').mockImplementationOnce(() => { throw new Error('Disk full'); });
    await press(root, 'save-edit');
    expect(texts(root)).toContain('The change could not be saved. Please try again.');
    expect(root.find(node => node.props.accessibilityLabel === 'Quantity' && !!node.props.onChangeText).props.value).toBe('300');
    expect(useShoppingStore.getState().itemsByUser['user-a']?.[0]?.quantity).toBe(200);
    await press(root, 'save-edit');
    expect(texts(root)).toContain('☐ Pasta – 300 g');
  });
});
