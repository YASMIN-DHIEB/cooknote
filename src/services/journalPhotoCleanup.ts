import { Alert } from 'react-native';
import { useJournalStore } from '../store/useJournalStore';
import { useRecipesStore } from '../store/useRecipesStore';
import { deleteRecipeImage } from './recipeImageService';

// A write and its rollback can both fail after the native write took effect.
// Keep these files until the next app session can restore the actual data.
const uncertainPhotos = new Set<string>();

export function protectUnconfirmedPhoto(path: string | null): void {
  if (path) uncertainPhotos.add(path);
}

/** Check every account, since a photo may be shared by multiple records. */
function isReferenced(path: string): boolean {
  const journals = Object.values(useJournalStore.getState().entriesByUser);
  const recipes = Object.values(useRecipesStore.getState().recipesByUser);
  return uncertainPhotos.has(path) ||
    journals.some(entries => entries.some(entry => entry.photoPath === path)) ||
    recipes.some(items => items.some(recipe => recipe.image === path)) ||
    useRecipesStore.getState().catalogue.some(recipe => recipe.image === path);
}

export function cleanupJournalPhoto(path: string | null, message: string): void {
  if (!path || isReferenced(path)) return;
  void deleteRecipeImage(path).catch(() => {
    Alert.alert('Photo cleanup failed', message, [
      { text: 'Dismiss', style: 'cancel' },
      { text: 'Retry cleanup', onPress: () => cleanupJournalPhoto(path, message) },
    ]);
  });
}
