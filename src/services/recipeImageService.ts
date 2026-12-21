import { Dirs, FileSystem } from 'react-native-file-access';

const RECIPE_IMAGE_DIRECTORY = 'recipe-images';
const OWNED_IMAGE_PATH_PATTERN = /^recipe-images\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|heic)$/i;

function getSafeExtension(fileName?: string, mimeType?: string): string {
  const extension = fileName?.match(/\.([a-zA-Z0-9]+)$/)?.[1]?.toLowerCase();
  if (extension !== undefined && /^(jpg|jpeg|png|webp|heic)$/.test(extension)) {
    return extension === 'jpeg' ? 'jpg' : extension;
  }

  switch (mimeType?.toLowerCase()) {
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'image/heic':
    case 'image/heif':
      return 'heic';
    default:
      return 'jpg';
  }
}

function isSupportedPickerUri(uri: string): boolean {
  return /^(file|content):\/\//i.test(uri);
}

function isOwnedRecipeImagePath(path: string): boolean {
  return OWNED_IMAGE_PATH_PATTERN.test(path);
}

function getAbsoluteImagePath(relativePath: string): string {
  return `${Dirs.DocumentDir}/${relativePath}`;
}

/** Copies a gallery selection into private app documents and returns its relative path. */
export async function copyRecipeImageToPrivateStorage(
  sourceUri: string,
  fileName?: string,
  mimeType?: string,
): Promise<string> {
  if (!isSupportedPickerUri(sourceUri)) {
    throw new TypeError('The selected image does not have a supported local URI.');
  }

  const imageDirectory = `${Dirs.DocumentDir}/${RECIPE_IMAGE_DIRECTORY}`;
  if (!(await FileSystem.isDir(imageDirectory))) {
    await FileSystem.mkdir(imageDirectory);
  }

  const extension = getSafeExtension(fileName, mimeType);
  let relativePath = '';
  let targetPath = '';

  do {
    const uniqueName = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}.${extension}`;
    relativePath = `${RECIPE_IMAGE_DIRECTORY}/${uniqueName}`;
    targetPath = getAbsoluteImagePath(relativePath);
  } while (await FileSystem.exists(targetPath));

  await FileSystem.cp(sourceUri, targetPath);
  return relativePath;
}

/** Resolves an app-owned relative image path for a React Native Image source. */
export function resolveRecipeImageUri(relativePath: string | null): string | null {
  if (relativePath === null || !isOwnedRecipeImagePath(relativePath)) {
    return null;
  }

  return `file://${getAbsoluteImagePath(relativePath)}`;
}

/** Deletes only files inside this service's recipe-images directory. */
export async function deleteRecipeImage(relativePath: string | null): Promise<boolean> {
  if (relativePath === null || !isOwnedRecipeImagePath(relativePath)) {
    return false;
  }

  const absolutePath = getAbsoluteImagePath(relativePath);
  if (!(await FileSystem.exists(absolutePath))) {
    return false;
  }

  await FileSystem.unlink(absolutePath);
  return true;
}
