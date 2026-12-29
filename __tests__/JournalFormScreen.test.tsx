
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
import { copyRecipeImageToPrivateStorage, deleteRecipeImage } from '../src/services/recipeImageService';
import { launchImageLibrary } from 'react-native-image-picker';
import { Alert, Text } from 'react-native';
import { zustandStorage } from '../src/store/storage';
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
  availableRecipes = recipes,
  onBrowseRecipes = jest.fn(),
) {
  await act(() => {
    renderer = ReactTestRenderer.create(
      <JournalFormScreen
        onCancel={onCancel}
        onSaved={onSaved}
        recipes={availableRecipes}
        onBrowseRecipes={onBrowseRecipes}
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
    jest.restoreAllMocks();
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

  it('locks photo actions and saving while the picker and copy are pending', async () => {
    let finishPicker: (() => void) | undefined;
    let finishCopy: (() => void) | undefined;
    jest.mocked(launchImageLibrary).mockImplementationOnce(() => new Promise(resolve => {
      finishPicker = () => resolve({ assets: [{ uri: 'file:///picked.jpg' }] });
    }));
    jest.mocked(copyRecipeImageToPrivateStorage).mockImplementationOnce(() => new Promise(resolve => {
      finishCopy = () => resolve('recipe-images/pending.jpg');
    }));
    const saved = jest.fn();
    const cancelled = jest.fn();
    const root = await renderForm(saved, cancelled);
    await press(root, 'recipe-r-1');
    await press(root, 'rating-4');
    await press(root, 'choose-photo');
    await press(root, 'choose-photo');
    await press(root, 'save');
    await press(root, 'cancel');
    expect(launchImageLibrary).toHaveBeenCalledTimes(1);
    expect(saved).not.toHaveBeenCalled();
    expect(cancelled).not.toHaveBeenCalled();
    await act(async () => { finishPicker?.(); });
    expect(copyRecipeImageToPrivateStorage).toHaveBeenCalledTimes(1);
    await press(root, 'save');
    await press(root, 'cancel');
    expect(entries()).toHaveLength(0);
    await act(async () => { finishCopy?.(); });
    await press(root, 'save');
    expect(entries()[0]?.photoPath).toBe('recipe-images/pending.jpg');
    expect(saved).toHaveBeenCalledTimes(1);
  });

  it('cleans up a copy that finishes after unmount', async () => {
    let finishCopy: (() => void) | undefined;
    jest.mocked(copyRecipeImageToPrivateStorage).mockImplementationOnce(() => new Promise(resolve => {
      finishCopy = () => resolve('recipe-images/late.jpg');
    }));
    const root = await renderForm();
    await press(root, 'choose-photo');
    await act(() => renderer?.unmount());
    await act(async () => { finishCopy?.(); });
    expect(deleteRecipeImage).toHaveBeenCalledWith('recipe-images/late.jpg');
  });

  it('never deletes an existing saved photo when replacing or cancelling', async () => {
    const entry = {
      id: 'entry-1', recipeId: 'r-1', recipeTitle: 'Tuna pasta',
      photoPath: 'recipe-images/original.jpg', rating: 4, comment: '',
      date: '2026-12-24T12:00:00.000Z',
    };
    await act(() => {
      renderer = ReactTestRenderer.create(
        <JournalFormScreen recipes={recipes} entry={entry} onSaved={jest.fn()} onCancel={jest.fn()} />,
      );
    });
    const root = renderer!.root;
    await press(root, 'choose-photo');
    await press(root, 'cancel');
    expect(deleteRecipeImage).toHaveBeenCalledWith('recipe-images/new.jpg');
    expect(deleteRecipeImage).not.toHaveBeenCalledWith(entry.photoPath);
  });

  it('explains an empty catalogue and cannot submit without a valid recipe', async () => {
    const saved = jest.fn();
    const browse = jest.fn();
    const root = await renderForm(saved, jest.fn(), [], browse);
    expect(root.findAllByType(Text).some(node =>
      typeof node.props.children === 'string' && node.props.children.includes('No recipes are available'),
    )).toBe(true);
    await press(root, 'rating-4');
    await press(root, 'save');
    expect(entries()).toHaveLength(0);
    expect(saved).not.toHaveBeenCalled();
    const button = root.find(node => node.props.accessibilityRole === 'button' &&
      typeof node.props.onPress === 'function' &&
      node.findAllByType(Text).some(text => text.props.children === 'Browse recipes'));
    await act(() => button.props.onPress());
    expect(browse).toHaveBeenCalledTimes(1);
  });

  it('keeps the draft and photo after a failed write and saves on retry', async () => {
    const saved = jest.fn();
    const root = await renderForm(saved);
    await press(root, 'recipe-r-1');
    await press(root, 'rating-4');
    await press(root, 'choose-photo');
    await act(() => {
      root.find(node => node.props.accessibilityLabel === 'Comment' && !!node.props.onChangeText)
        .props.onChangeText('Keep this note');
    });
    jest.spyOn(zustandStorage, 'setItem').mockImplementationOnce(() => { throw new Error('Disk full'); });
    await press(root, 'save');
    expect(entries()).toHaveLength(0);
    expect(saved).not.toHaveBeenCalled();
    expect(root.findAllByType(Text).some(node => node.props.children === 'The change could not be saved. Please try again.')).toBe(true);
    expect(root.find(node => node.props.accessibilityLabel === 'Comment' && !!node.props.onChangeText).props.value).toBe('Keep this note');
    expect(deleteRecipeImage).not.toHaveBeenCalled();
    await press(root, 'save');
    expect(entries()[0]).toMatchObject({ comment: 'Keep this note', photoPath: 'recipe-images/new.jpg' });
    expect(saved).toHaveBeenCalledTimes(1);
  });

  it('reports cleanup failure separately after a successful edit', async () => {
    const draft = {
      recipeId: 'r-1', recipeTitle: 'Tuna pasta', rating: 4, comment: '',
      date: '2026-12-24T12:00:00.000Z', photoPath: 'recipe-images/old.jpg',
    };
    await act(() => { useJournalStore.getState().addEntry(draft); });
    const entry = entries()[0];
    if (!entry) throw new Error('Entry not found.');
    const saved = jest.fn();
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await act(() => {
      renderer = ReactTestRenderer.create(<JournalFormScreen recipes={recipes} entry={entry} onSaved={saved} onCancel={jest.fn()} />);
    });
    const root = renderer!.root;
    await press(root, 'choose-photo');
    jest.mocked(deleteRecipeImage).mockRejectedValueOnce(new Error('File busy'));
    await press(root, 'save');
    expect(entries()[0]?.photoPath).toBe('recipe-images/new.jpg');
    expect(saved).toHaveBeenCalledTimes(1);
    expect(alert).toHaveBeenCalledWith('Photo cleanup failed', expect.stringContaining('entry was saved'), expect.any(Array));
  });

  it('keeps a photo when both the write and rollback fail', async () => {
    const root = await renderForm();
    await press(root, 'recipe-r-1');
    await press(root, 'rating-4');
    await press(root, 'choose-photo');
    const write = jest.spyOn(zustandStorage, 'setItem').mockImplementation(() => { throw new Error('Disk full'); });
    await press(root, 'save');
    write.mockRestore();
    expect(entries()).toHaveLength(0);
    expect(root.findAllByType(Text).some(node => node.props.children ===
      'Local storage could not be confirmed. Check device storage and try again.')).toBe(true);
    await press(root, 'cancel');
    await act(() => renderer?.unmount());
    expect(deleteRecipeImage).not.toHaveBeenCalledWith('recipe-images/new.jpg');
  });
});
