import { loadTestCatalogue } from '../test-utils/recipeCatalogue';
import { recipeRepository } from '../src/repositories/recipeRepository';
import { useRecipesStore } from '../src/store/useRecipesStore';
import type { Recipe } from '../src/types/recipe';
import React from 'react';
import { Text } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import App from '../App';
import { useAuthStore } from '../src/store/useAuthStore';
import * as favoritesMigration from '../src/store/migrateFavorites';
import type { StoredUser } from '../src/types/user';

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
jest.mock('react-native-file-access', () => ({
  Dirs: { DocumentDir: '/documents' },
  FileSystem: {
    isDir: jest.fn().mockResolvedValue(true),
    mkdir: jest.fn().mockResolvedValue(undefined),
    exists: jest.fn().mockResolvedValue(false),
    cp: jest.fn().mockResolvedValue(undefined),
    unlink: jest.fn().mockResolvedValue(undefined),
  },
}));
jest.mock('react-native-image-picker', () => ({ launchImageLibrary: jest.fn() }));
jest.mock('react-native-vision-camera', () => ({
  Camera: () => null,
  useCameraDevice: jest.fn(() => undefined),
  useCameraPermission: jest.fn(() => ({
    canRequestPermission: false,
    hasPermission: false,
    requestPermission: jest.fn(),
  })),
  usePhotoOutput: jest.fn(() => ({})),
}));
jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default,
);

const user: StoredUser = {
  id: 'test-user',
  name: 'Test User',
  email: 'test@example.com',
  passwordSalt: 'test-salt',
  passwordHash: 'test-hash',
};

let renderer: ReactTestRenderer.ReactTestRenderer | undefined;

async function renderApp() {
  await act(() => {
    renderer = ReactTestRenderer.create(<App />);
  });
}

function visibleText() {
  return renderer!.root.findAllByType(Text).map(node => node.props.children);
}

it('keeps navigation hidden until favorites migration completes', async () => {
  let finishMigration!: () => void;
  const migration = new Promise<void>(resolve => { finishMigration = resolve; });
  const migrate = jest.spyOn(favoritesMigration, 'migrateLegacyFavorites').mockReturnValue(migration);
  try {
    await renderApp();
    expect(migrate).toHaveBeenCalled();
    expect(visibleText()).toContain('Loading local data…');
    expect(visibleText()).not.toContain('Log in');
    await act(async () => { finishMigration(); await migration; });
    expect(visibleText()).toContain('Log in');
  } finally {
    migrate.mockRestore();
  }
});

let catalogue: Recipe[];
beforeAll(async () => { catalogue = await loadTestCatalogue(); });

beforeEach(() => {
  useRecipesStore.setState({ catalogue: [], catalogueStatus: 'idle', catalogueError: null });
  jest.spyOn(recipeRepository, 'getAll').mockResolvedValue(catalogue);
  useAuthStore.setState({ users: [], currentUserId: null, status: 'idle', error: null });
});

afterEach(async () => {
  await act(() => renderer?.unmount());
  renderer = undefined;
  jest.restoreAllMocks();
});

it('waits for hydration before rendering navigation', async () => {
  const storage = useAuthStore.persist.getOptions().storage;
  let finishRead!: (value: { state: { users: StoredUser[]; currentUserId: string | null }; version: number }) => void;
  const read = new Promise<{
    state: { users: StoredUser[]; currentUserId: string | null };
    version: number;
  }>(resolve => { finishRead = resolve; });
  useAuthStore.persist.setOptions({
    storage: { getItem: () => read, setItem: jest.fn(), removeItem: jest.fn() },
  });
  try {
    void useAuthStore.persist.rehydrate();
    await renderApp();
    expect(visibleText()).toContain('Loading local data…');
    expect(visibleText()).not.toContain('Log in');
    await act(async () => {
      finishRead({ state: { users: [], currentUserId: null }, version: 1 });
      await read;
    });
    expect(visibleText()).toContain('Log in');
  } finally {
    useAuthStore.persist.setOptions({ storage });
  }
});

it('shows authentication when logged out', async () => {
  expect(useAuthStore.persist.hasHydrated()).toBe(true);
  await renderApp();
  expect(visibleText()).toContain('Log in');
  expect(visibleText()).not.toContain('Discover recipes');
});

it('shows the main tabs for a logged-in session', async () => {
  useAuthStore.setState({ users: [user], currentUserId: user.id });
  await renderApp();
  expect(visibleText()).toContain('Discover recipes');
  expect(visibleText()).toEqual(expect.arrayContaining(['Discover', 'My Recipes', 'Shopping', 'Journal']));
  expect(visibleText()).not.toContain('Log in');
});

it('returns to authentication when logging out', async () => {
  useAuthStore.setState({ users: [user], currentUserId: user.id });
  await renderApp();
  const logout = renderer!.root.findAll(
    node => node.props.onPress === useAuthStore.getState().logout,
  )[0];
  if (!logout) {
    throw new Error('Logout button not found');
  }
  await act(() => logout.props.onPress());
  expect(useAuthStore.getState().currentUserId).toBeNull();
  expect(visibleText()).toContain('Log in');
  expect(visibleText()).not.toContain('Discover recipes');
});
