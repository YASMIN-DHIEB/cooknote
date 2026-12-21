jest.mock('react-native-file-access', () => ({
  __esModule: true,
  Dirs: { DocumentDir: '/private/documents' },
  FileSystem: {
    cp: jest.fn(),
    exists: jest.fn(),
    isDir: jest.fn(),
    mkdir: jest.fn(),
    unlink: jest.fn(),
  },
}));

import { Dirs, FileSystem } from 'react-native-file-access';
import {
  copyRecipeImageToPrivateStorage,
  deleteRecipeImage,
  resolveRecipeImageUri,
} from '../src/services/recipeImageService';

describe('recipeImageService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(FileSystem, 'isDir').mockResolvedValue(true);
    jest.spyOn(FileSystem, 'exists').mockResolvedValue(false);
    jest.spyOn(FileSystem, 'cp').mockResolvedValue(undefined);
    jest.spyOn(FileSystem, 'mkdir').mockResolvedValue(`${Dirs.DocumentDir}/recipe-images`);
    jest.spyOn(FileSystem, 'unlink').mockResolvedValue(undefined);
  });

  it('copies a gallery image into private documents and returns a relative path', async () => {
    const path = await copyRecipeImageToPrivateStorage(
      'content://picker/photo-1',
      'dish.png',
      'image/png',
    );

    expect(path).toMatch(/^recipe-images\/[a-z0-9-]+\.png$/);
    expect(FileSystem.cp).toHaveBeenCalledWith(
      'content://picker/photo-1',
      `${Dirs.DocumentDir}/${path}`,
    );
  });

  it('creates the image directory before copying when absent', async () => {
    jest.spyOn(FileSystem, 'isDir').mockResolvedValue(false);

    await copyRecipeImageToPrivateStorage('file:///cache/photo', 'dish.jpg');

    expect(FileSystem.mkdir).toHaveBeenCalledWith(`${Dirs.DocumentDir}/recipe-images`);
  });

  it('rejects non-local picker URIs', async () => {
    await expect(copyRecipeImageToPrivateStorage('https://example.test/photo.jpg')).rejects.toThrow(
      'supported local URI',
    );
    expect(FileSystem.cp).not.toHaveBeenCalled();
  });

  it('resolves only app-owned relative paths to file URIs', () => {
    expect(resolveRecipeImageUri('recipe-images/photo-1.jpg')).toBe(
      'file:///private/documents/recipe-images/photo-1.jpg',
    );
    expect(resolveRecipeImageUri('../outside.jpg')).toBeNull();
    expect(resolveRecipeImageUri('file:///outside.jpg')).toBeNull();
    expect(resolveRecipeImageUri(null)).toBeNull();
  });

  it('deletes only an existing app-owned image', async () => {
    jest.spyOn(FileSystem, 'exists').mockResolvedValue(true);

    await expect(deleteRecipeImage('recipe-images/photo-1.jpg')).resolves.toBe(true);
    expect(FileSystem.unlink).toHaveBeenCalledWith(
      `${Dirs.DocumentDir}/recipe-images/photo-1.jpg`,
    );

    await expect(deleteRecipeImage('../outside.jpg')).resolves.toBe(false);
  });
});
