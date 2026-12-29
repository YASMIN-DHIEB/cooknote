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
import { Text, TextInput } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { RegisterScreen } from '../src/screens/RegisterScreen';
import { useAuthStore } from '../src/store/useAuthStore';

let renderer: ReactTestRenderer.ReactTestRenderer | undefined;

async function renderScreen(onLogin = jest.fn()) {
  await act(() => {
    renderer = ReactTestRenderer.create(<RegisterScreen onLogin={onLogin} />);
  });
  return renderer!.root;
}

async function fill(
  root: ReactTestRenderer.ReactTestInstance,
  values: string[],
) {
  const inputs = root.findAllByType(TextInput);
  for (const [index, value] of values.entries()) {
    await act(() => inputs[index]!.props.onChangeText(value));
  }
}

async function press(root: ReactTestRenderer.ReactTestInstance) {
  await act(async () => {
    const button = root.findAll(
      node => node.props.accessibilityRole === 'button' &&
        node.props.accessibilityLabel !== 'Back to log in' && !!node.props.onPress,
    )[0];
    if (!button) {
      throw new Error('Register button not found');
    }
    await button.props.onPress();
  });
}

const texts = (root: ReactTestRenderer.ReactTestInstance) =>
  root.findAllByType(Text).map(node => node.props.children);

describe('RegisterScreen', () => {
  beforeEach(async () => {
    await act(() => {
      useAuthStore.setState({
        users: [],
        currentUserId: null,
        status: 'idle',
        error: null,
      });
    });
  });

  afterEach(async () => {
    await act(() => renderer?.unmount());
    renderer = undefined;
  });

  it('shows field errors and creates no account', async () => {
    const root = await renderScreen();

    await press(root);

    expect(texts(root)).toContain('Enter a valid email address.');
    expect(useAuthStore.getState().users).toHaveLength(0);
  });

  it('registers a valid user', async () => {
    const root = await renderScreen();

    await fill(root, [
      'Roua',
      'roua@example.com',
      'test-password',
      'test-password',
    ]);
    await press(root);

    expect(useAuthStore.getState().users).toHaveLength(1);
    expect(useAuthStore.getState().currentUserId).not.toBeNull();
  });

  it('returns to login', async () => {
    const onLogin = jest.fn();
    const root = await renderScreen(onLogin);
    const button = root.findAll(
      node => node.props.accessibilityLabel === 'Back to log in' && !!node.props.onPress,
    )[0];
    if (!button) {
      throw new Error('Login button not found');
    }
    await act(() => button.props.onPress());
    expect(onLogin).toHaveBeenCalledTimes(1);
  });
});
