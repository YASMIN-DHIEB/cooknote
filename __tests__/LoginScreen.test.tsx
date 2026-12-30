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
import { LoginScreen } from '../src/screens/LoginScreen';
import { useAuthStore } from '../src/store/useAuthStore';

let renderer: ReactTestRenderer.ReactTestRenderer | undefined;

async function renderScreen(onRegister = jest.fn(), onContinueAsGuest?: () => void) {
  await act(() => {
    renderer = ReactTestRenderer.create(
      <LoginScreen onRegister={onRegister} onContinueAsGuest={onContinueAsGuest} />,
    );
  });
  return renderer!.root;
}

async function press(root: ReactTestRenderer.ReactTestInstance, testID: string) {
  await act(async () => {
    const button = root.find(
      node => node.props.testID === testID && !!node.props.onPress,
    );
    await button.props.onPress();
  });
}

async function fill(root: ReactTestRenderer.ReactTestInstance, password: string) {
  const [emailInput, passwordInput] = root.findAllByType(TextInput);
  await act(() => emailInput!.props.onChangeText('roua@example.com'));
  await act(() => passwordInput!.props.onChangeText(password));
}

describe('LoginScreen', () => {
beforeEach(async () => {
  await act(async () => {
    useAuthStore.setState({
      users: [],
      currentUserId: null,
      status: 'idle',
      error: null,
    });

    await useAuthStore.getState().register({
      name: 'Roua',
      email: 'roua@example.com',
      password: 'test-password',
      confirmPassword: 'test-password',
    });

    useAuthStore.getState().logout();
  });
});
    afterEach(async () => {
  await act(() => renderer?.unmount());
  renderer = undefined;
});

  it('logs in with the right password', async () => {
    const root = await renderScreen();

    await fill(root, 'test-password');
    await press(root, 'login-button');

    expect(useAuthStore.getState().currentUserId).not.toBeNull();
  }, 30000);

  it('continues as a guest without changing the authentication state', async () => {
    const onContinueAsGuest = jest.fn();
    const root = await renderScreen(jest.fn(), onContinueAsGuest);

    await act(async () => {
      const button = root.find(
        node => node.props.accessibilityLabel === 'Continue as Guest'
          && typeof node.props.onPress === 'function',
      );
      button.props.onPress();
    });

    expect(onContinueAsGuest).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState().currentUserId).toBeNull();
  });

  it('shows a generic error for a wrong password', async () => {
    const root = await renderScreen();

    await fill(root, 'wrong-password');
    await press(root, 'login-button');

    const texts = root.findAllByType(Text).map(node => node.props.children);
    expect(texts).toContain('Incorrect email or password.');
    expect(useAuthStore.getState().currentUserId).toBeNull();
  });

  it('shows and hides the password', async () => {
    const root = await renderScreen();
    const isHidden = () => root.findAllByType(TextInput)[1]!.props.secureTextEntry;

    expect(isHidden()).toBe(true);
    await press(root, 'toggle-password');
    expect(isHidden()).toBe(false);
  });

  it('opens registration', async () => {
    const onRegister = jest.fn();
    const root = await renderScreen(onRegister);
    const button = root.findAll(
      node => node.props.accessibilityLabel === 'Create an account' && !!node.props.onPress,
    )[0];
    if (!button) {
      throw new Error('Registration button not found');
    }
    await act(() => button.props.onPress());
    expect(onRegister).toHaveBeenCalledTimes(1);
  });
});
