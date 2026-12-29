jest.mock('react-native-mmkv', () => ({
  createMMKV: () => ({ getString: () => undefined, set: jest.fn(), remove: jest.fn() }),
}));

import React from 'react';
import { act, create } from 'react-test-renderer';
import type { ReactTestRenderer } from 'react-test-renderer';
import { launchImageLibrary } from 'react-native-image-picker';
import {
  copyRecipeImageToPrivateStorage,
  deleteRecipeImage,
} from '../src/services/recipeImageService';
import { RecipeFormScreen } from '../src/screens/RecipeFormScreen';
import { PersistedActionError } from '../src/store/runPersistedAction';
import type { RecipeDraft } from '../src/types/recipe';

jest.mock('react-native-image-picker', () => ({
  launchImageLibrary: jest.fn(),
}));

jest.mock('../src/services/recipeImageService', () => ({
  copyRecipeImageToPrivateStorage: jest.fn(),
  deleteRecipeImage: jest.fn(),
}));

jest.mock('../src/components/atoms/RecipeImage', () => {
  const MockReact = require('react') as typeof import('react');
  const { View: MockView } = require('react-native') as typeof import('react-native');
  return {
    RecipeImage: ({ imagePath }: { imagePath: string | null }) =>
      MockReact.createElement(MockView, {
        accessibilityLabel: imagePath ?? 'no-image',
        testID: 'recipe-image-preview',
      }),
  };
});

jest.mock('../src/components/organisms/RecipeCameraCapture', () => ({
  RecipeCameraCapture: () => null,
}));

const mockLaunchImageLibrary = jest.mocked(launchImageLibrary);
const mockCopyImage = jest.mocked(copyRecipeImageToPrivateStorage);
const mockDeleteImage = jest.mocked(deleteRecipeImage);
const storedImagePath = 'recipe-images/new-photo.jpg';

const initialRecipe: RecipeDraft = {
  title: 'Test recipe',
  description: 'A recipe for testing the form.',
  category: 'dinner',
  difficulty: 'easy',
  prepTimeMinutes: 10,
  cookTimeMinutes: 20,
  servings: 2,
  ingredients: [{ name: 'Tomato', quantity: 2, unit: 'pieces' }],
  instructions: ['Chop the tomato.'],
  tags: [],
  image: null,
};

async function selectGalleryImage(renderer: ReactTestRenderer): Promise<void> {
  await act(async () => {
    renderer.root.findByProps({
      accessibilityLabel: 'Choose recipe photo from gallery',
    }).props.onPress();
    await Promise.resolve();
  });
}

function renderForm(onSave: (draft: RecipeDraft) => void): ReactTestRenderer {
  let renderer: ReactTestRenderer | undefined;
  act(() => {
    renderer = create(
      <RecipeFormScreen
        initialRecipe={initialRecipe}
        mode="edit"
        onCancel={jest.fn()}
        onSave={onSave}
      />,
    );
  });
  if (renderer === undefined) {
    throw new Error('Recipe form did not render.');
  }
  return renderer;
}

describe('RecipeFormScreen image removal', () => {
  jest.setTimeout(30000);

  beforeEach(() => {
    jest.clearAllMocks();
    mockLaunchImageLibrary.mockResolvedValue({
      assets: [
        {
          fileName: 'new-photo.jpg',
          type: 'image/jpeg',
          uri: 'file:///cache/new-photo.jpg',
        },
      ],
    });
    mockCopyImage.mockResolvedValue(storedImagePath);
    mockDeleteImage.mockResolvedValue(true);
  });

  it('removes a newly copied image and clears its preview', async () => {
    const onSave = jest.fn();
    const renderer = renderForm(onSave);
    await selectGalleryImage(renderer);

    await act(async () => {
      renderer.root.findByProps({ accessibilityLabel: 'Remove recipe photo' }).props.onPress();
      await Promise.resolve();
    });

    expect(mockDeleteImage).toHaveBeenCalledWith(storedImagePath);
    expect(renderer.root.findAllByProps({ testID: 'recipe-image-preview' })).toHaveLength(0);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('keeps a failed-to-remove image selected and referenced by the following save', async () => {
    const onSave = jest.fn();
    const renderer = renderForm(onSave);
    await selectGalleryImage(renderer);
    mockDeleteImage.mockRejectedValueOnce(new Error('file system unavailable'));

    await act(async () => {
      renderer.root.findByProps({ accessibilityLabel: 'Remove recipe photo' }).props.onPress();
      await Promise.resolve();
    });

    expect(renderer.root.findByProps({ testID: 'recipe-image-preview' }).props.accessibilityLabel).toBe(
      storedImagePath,
    );

    await act(async () => {
      renderer.root.findByProps({ accessibilityLabel: 'Save recipe' }).props.onPress();
      await Promise.resolve();
    });

    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ image: storedImagePath }));
  });

  it('keeps the draft and copied photo after a failed save and allows retry', async () => {
    const onSave = jest.fn()
      .mockImplementationOnce(() => { throw new PersistedActionError(false); });
    const renderer = renderForm(onSave);
    await selectGalleryImage(renderer);
    const save = async () => {
      await act(async () => {
        renderer.root.findByProps({ accessibilityLabel: 'Save recipe' }).props.onPress();
        await Promise.resolve();
      });
    };
    await save();
    expect(mockDeleteImage).not.toHaveBeenCalled();
    expect(renderer.root.findByProps({ testID: 'recipe-image-preview' }).props.accessibilityLabel)
      .toBe(storedImagePath);
    expect(renderer.root.findByProps({ accessibilityLabel: 'Recipe title' }).props.value)
      .toBe(initialRecipe.title);
    await save();
    expect(onSave).toHaveBeenCalledTimes(2);
    expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ image: storedImagePath }));
    act(() => renderer.unmount());
    expect(mockDeleteImage).not.toHaveBeenCalled();
  });

  it('never deletes the copied photo when a failed save has an unconfirmed rollback', async () => {
    const renderer = renderForm(jest.fn(() => { throw new PersistedActionError(true); }));
    await selectGalleryImage(renderer);
    await act(async () => {
      renderer.root.findByProps({ accessibilityLabel: 'Save recipe' }).props.onPress();
      await Promise.resolve();
    });
    await act(async () => {
      renderer.root.findByProps({ accessibilityLabel: 'Remove recipe photo' }).props.onPress();
      await Promise.resolve();
    });
    act(() => renderer.unmount());
    expect(mockDeleteImage).not.toHaveBeenCalled();
  });
});
