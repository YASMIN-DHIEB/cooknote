import React from 'react';
import { Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { createNavigationContainerRef, NavigationContainer } from '@react-navigation/native';
import App from '../App';
import { PrivateNavigator } from '../src/navigation/PrivateNavigator';
import type { PrivateStackParamList } from '../src/navigation/types';
import { useAuthStore } from '../src/store/useAuthStore';
import { useRecipesStore } from '../src/store/useRecipesStore';
import { recipeRepository } from '../src/repositories/recipeRepository';
import { loadTestCatalogue } from '../test-utils/recipeCatalogue';

jest.mock('react-native-mmkv', () => {
  const data = new Map<string, string>();
  return { createMMKV: () => ({
    getString: (key: string) => data.get(key),
    set: (key: string, value: string) => data.set(key, value),
    remove: (key: string) => data.delete(key),
  }) };
});
jest.mock('react-native-quick-crypto', () => require('crypto'));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('react-native-file-access', () => ({ Dirs: { DocumentDir: '/documents' }, FileSystem: {} }));
jest.mock('react-native-image-picker', () => ({ launchImageLibrary: jest.fn() }));
jest.mock('react-native-vision-camera', () => ({
  Camera: () => null, useCameraDevice: () => undefined,
  useCameraPermission: () => ({ hasPermission: false, canRequestPermission: false }),
  usePhotoOutput: () => ({}),
}));

const user = {
  id: 'alice', name: 'Alice', email: 'alice@example.com',
  passwordSalt: 'salt', passwordHash: 'hash',
};
const navigation = createNavigationContainerRef<PrivateStackParamList>();
let tree: ReactTestRenderer | undefined;
let catalogue: Awaited<ReturnType<typeof loadTestCatalogue>>;

beforeAll(async () => { catalogue = await loadTestCatalogue(); });
beforeEach(() => {
  useAuthStore.setState({ users: [user], currentUserId: user.id });
  useRecipesStore.setState({ catalogue: [], catalogueStatus: 'idle', recipesByUser: {} });
  jest.spyOn(recipeRepository, 'getAll').mockResolvedValue(catalogue);
});
afterEach(async () => {
  await act(async () => { tree?.unmount(); });
  tree = undefined;
  useAuthStore.setState({ users: [], currentUserId: null });
  jest.restoreAllMocks();
});

function pressLabel(label: string) {
  const button = tree?.root.findAll(node =>
    node.props.accessibilityLabel === label && typeof node.props.onPress === 'function',
  ).at(-1);
  if (!button) throw new Error(`Button not found: ${label}`);
  button.props.onPress();
}

it('has four tabs and opens Profile from every header, preserving the active stack on return', async () => {
  await act(async () => {
    tree = create(<NavigationContainer ref={navigation}><PrivateNavigator /></NavigationContainer>);
  });
  const tabs = navigation.getRootState()?.routes.find(route => route.name === 'MainTabs')?.state;
  expect(tabs?.routes.map(route => route.name)).toEqual([
    'DiscoverTab', 'MyRecipesTab', 'ShoppingTab', 'JournalTab',
  ]);

  await act(async () => {
    navigation.navigate('MainTabs', {
      screen: 'DiscoverTab', params: { screen: 'Category', params: { category: 'lunch' } },
    });
  });
  const cases = [
    { tab: 'DiscoverTab', route: 'Category' },
    { tab: 'MyRecipesTab', route: 'MyRecipes' },
    { tab: 'ShoppingTab', route: 'ShoppingTab' },
    { tab: 'JournalTab', route: 'JournalList' },
  ] as const;
  for (const { tab, route } of cases) {
    if (tab !== 'DiscoverTab') {
      await act(async () => { navigation.navigate('MainTabs', { screen: tab }); });
    }
    expect(navigation.getCurrentRoute()?.name).toBe(route);
    await act(async () => { pressLabel('Open Profile'); });
    expect(navigation.getCurrentRoute()?.name).toBe('Profile');
    await act(async () => { navigation.goBack(); });
    expect(navigation.getCurrentRoute()?.name).toBe(route);
  }
});

it('shows only Discover and exits guest mode through the guest header', async () => {
  const onExitGuest = jest.fn();
  await act(async () => {
    tree = create(
      <NavigationContainer ref={navigation}>
        <PrivateNavigator isGuest onExitGuest={onExitGuest} />
      </NavigationContainer>,
    );
  });

  const tabs = navigation.getRootState()?.routes.find(route => route.name === 'MainTabs')?.state;
  expect(tabs?.routes.map(route => route.name)).toEqual(['DiscoverTab']);

  await act(async () => { pressLabel('Exit guest'); });
  expect(onExitGuest).toHaveBeenCalledTimes(1);
});

it('enters guest mode from Login and returns to Login on exit', async () => {
  useAuthStore.setState({ users: [], currentUserId: null });
  await act(async () => { tree = create(<App />); });

  await act(async () => { pressLabel('Continue as Guest'); });
  expect(tree?.root.findAllByType(Text).some(node => node.props.children === 'Discover')).toBe(true);
  expect(tree?.root.findAllByType(Text).some(node => node.props.children === 'My Recipes')).toBe(false);
  expect(tree?.root.findAllByType(Text).some(node => node.props.children === 'Shopping')).toBe(false);
  expect(tree?.root.findAllByType(Text).some(node => node.props.children === 'Journal')).toBe(false);

  await act(async () => { pressLabel('Exit guest'); });
  expect(tree?.root.findAllByType(Text).some(node => node.props.children === 'Log in')).toBe(true);
});

it('returns to Login when logging out from Profile', async () => {
  await act(async () => { tree = create(<App />); });
  await act(async () => { pressLabel('Open Profile'); });
  await act(async () => { pressLabel('Log out'); });
  expect(useAuthStore.getState().currentUserId).toBeNull();
  expect(tree?.root.findAllByType(Text).some(node => node.props.children === 'Log in')).toBe(true);
});
