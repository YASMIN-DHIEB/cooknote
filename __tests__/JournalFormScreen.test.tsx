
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

jest.mock('../src/components/organisms/RecipeCameraCapture', () => ({
  RecipeCameraCapture: () => null,
}));

jest.mock('../src/services/recipeImageService', () => ({
  copyRecipeImageToPrivateStorage: jest.fn(
    async () => 'recipe-images/new.jpg',
  ),
  deleteRecipeImage: jest.fn(async () => true),
  resolveRecipeImageUri: () => null,
}));

jest.mock('react-native-image-picker', () => ({
  launchImageLibrary: jest.fn(async () => ({
    assets: [{ uri: 'file:///picked.jpg' }],
  })),
}));

import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { JournalFormScreen } from '../src/screens/JournalFormScreen';
import { deleteRecipeImage } from '../src/services/recipeImageService';
import { useAuthStore } from '../src/store/useAuthStore';
import {
  selectJournalEntries,
  useJournalStore,
} from '../src/store/useJournalStore';

const recipes = [{ id: 'r-1', title: 'Tuna pasta' }];

let renderer: ReactTestRenderer.ReactTestRenderer | undefined;

async function renderForm(
  onSaved = jest.fn(),
  onCancel = jest.fn(),
) {
  await act(() => {
    renderer = ReactTestRenderer.create(
      <JournalFormScreen
        onCancel={onCancel}
        onSaved={onSaved}
        recipes={recipes}
      />,
    );
  });

  return renderer!.root;
}

async function press(
  root: ReactTestRenderer.ReactTestInstance,
  testID: string,
) {
  await act(async () => {
    await root
      .find(node => node.props.testID === testID && !!node.props.onPress)
      .props.onPress();
  });
}

const entries = () =>
  selectJournalEntries('user-a')(useJournalStore.getState());

describe('JournalFormScreen', () => {
  beforeEach(async () => {
    jest.clearAllMocks();

    await act(() => {
      useAuthStore.setState({ currentUserId: 'user-a' });
      useJournalStore.setState({ entriesByUser: {} });
    });
  });

  afterEach(async () => {
    await act(() => renderer?.unmount());
    renderer = undefined;
  });

  it('requires a recipe and a rating', async () => {
    const onSaved = jest.fn();
    const root = await renderForm(onSaved);

    await press(root, 'save');

    expect(onSaved).not.toHaveBeenCalled();
    expect(entries()).toHaveLength(0);
  });

  it('saves an entry with a gallery photo', async () => {
    const onSaved = jest.fn();
    const root = await renderForm(onSaved);

    await press(root, 'recipe-r-1');
    await press(root, 'rating-4');
    await press(root, 'choose-photo');
    await press(root, 'save');

    expect(entries()[0]).toMatchObject({
      rating: 4,
      photoPath: 'recipe-images/new.jpg',
    });

    expect(onSaved).toHaveBeenCalled();
  });

  it('deletes an unsaved photo on cancel', async () => {
    const root = await renderForm();

    await press(root, 'choose-photo');
    await press(root, 'cancel');

    expect(deleteRecipeImage).toHaveBeenCalledWith(
      'recipe-images/new.jpg',
    );
  });
});
