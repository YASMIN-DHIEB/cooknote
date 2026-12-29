import { radius, shadows, spacing, touchTarget, typography, type ThemeColors } from '../theme';
import { useTheme, useThemeStyles } from '../theme/ThemeContext';

import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { AppLayout } from '../components/templates/AppLayout';
import { RecipeImage } from '../components/atoms/RecipeImage';
import { RecipeCameraCapture } from '../components/organisms/RecipeCameraCapture';
import {
  copyRecipeImageToPrivateStorage,
} from '../services/recipeImageService';
import { cleanupJournalPhoto, protectUnconfirmedPhoto } from '../services/journalPhotoCleanup';
import { PersistedActionError, persistenceErrorMessage, runPersistedAction } from '../store/runPersistedAction';
import { useJournalStore } from '../store/useJournalStore';
import type { JournalEntry } from '../types/journal';
import type { Recipe } from '../types/recipe';

type Props = {
  recipes: readonly Pick<Recipe, 'id' | 'title'>[];
  /** Present when editing an existing entry. */
  entry?: JournalEntry;
  initialRecipeId?: string;
  onSaved: () => void;
  onCancel: () => void;
  onBrowseRecipes?: () => void;
};

const RATINGS = [1, 2, 3, 4, 5] as const;

export function JournalFormScreen({
  recipes,
  entry,
  initialRecipeId,
  onSaved,
  onCancel,
  onBrowseRecipes,
}: Props) {
  const { colors } = useTheme();
  const styles = useThemeStyles(createStyles);

  const originalPhoto = entry?.photoPath ?? null;
  const [recipeId, setRecipeId] = useState(entry?.recipeId ?? initialRecipeId ?? null);
  const [rating, setRating] = useState(entry?.rating ?? 0);
  const [comment, setComment] = useState(entry?.comment ?? '');
  const [photoPath, setPhotoPath] = useState(originalPhoto);
  const [isCameraOpen, setCameraOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPickingPhoto, setIsPickingPhoto] = useState(false);
  const mounted = useRef(false);
  const photoBusy = useRef(false);
  // Only files created during this form session may be discarded.
  const pendingPhotos = useRef(new Set<string>());

  useEffect(() => {
    mounted.current = true;
    const pending = pendingPhotos.current;
    return () => {
      mounted.current = false;
      for (const path of pending) cleanupJournalPhoto(path, 'An unused photo could not be removed.');
      pending.clear();
    };
  }, []);

  const addEntry = useJournalStore(state => state.addEntry);
  const updateEntry = useJournalStore(state => state.updateEntry);

  const discardPending = (path: string | null) => {
    if (path === null || !pendingPhotos.current.has(path)) return;
    pendingPhotos.current.delete(path);
    cleanupJournalPhoto(path, 'An unused photo could not be removed.');
  };

  const changePhoto = (next: string | null) => {
    if (next !== null) pendingPhotos.current.add(next);
    if (photoPath !== next) discardPending(photoPath);
    setPhotoPath(next);
  };

  const choosePhoto = async () => {
    if (photoBusy.current) return;
    photoBusy.current = true;
    setIsPickingPhoto(true);
    try {
      const response = await launchImageLibrary({
        mediaType: 'photo',
        selectionLimit: 1,
      });

      if (!mounted.current || response.didCancel) return;
      if (response.errorCode) {
        Alert.alert('Photo unavailable', response.errorMessage ?? 'Unable to choose this photo. Please try again.');
        return;
      }
      const asset = response.assets?.[0];
      if (!asset?.uri) {
        Alert.alert('Photo unavailable', 'The selected photo has no local file. Please try again.');
        return;
      }
      const path = await copyRecipeImageToPrivateStorage(asset.uri, asset.fileName, asset.type);
      if (!mounted.current) {
        cleanupJournalPhoto(path, 'An unused photo could not be removed.');
        return;
      }
      changePhoto(path);
    } catch {
      if (mounted.current) Alert.alert('Photo unavailable', 'The photo could not be saved. Please try again.');
    } finally {
      photoBusy.current = false;
      if (mounted.current) setIsPickingPhoto(false);
    }
  };

  const save = () => {
    if (photoBusy.current) return;
    const title = recipes.find(recipe => recipe.id === recipeId)?.title;

    if (!recipeId || !title || rating === 0) {
      setError('Choose a recipe and a rating.');
      return;
    }

    const draft = {
      recipeId,
      recipeTitle: title,
      photoPath,
      rating,
      comment: comment.trim(),
      date: entry?.date ?? new Date().toISOString(),
    };

    let saved: boolean;
    try {
      saved = runPersistedAction(useJournalStore, () => entry
        ? updateEntry(entry.id, draft)
        : addEntry(draft));
    } catch (failure) {
      // A failed rollback leaves the disk state uncertain. Keep the photo.
      if (failure instanceof PersistedActionError && failure.rollbackUnconfirmed) {
        protectUnconfirmedPhoto(photoPath);
        protectUnconfirmedPhoto(originalPhoto);
        if (photoPath) pendingPhotos.current.delete(photoPath);
      }
      setError(persistenceErrorMessage(failure));
      return;
    }

    if (!saved) {
      setError('The entry could not be saved. Please log in again.');
      return;
    }

    // The saved photo now belongs to the journal entry.
    if (photoPath !== null) pendingPhotos.current.delete(photoPath);
    onSaved();
    if (originalPhoto !== photoPath) {
      cleanupJournalPhoto(originalPhoto, 'The entry was saved, but its previous photo could not be removed.');
    }
  };

  const cancel = () => {
    if (photoBusy.current) return;
    discardPending(photoPath);
    onCancel();
  };

  if (isCameraOpen) {
    return (
      <RecipeCameraCapture
        onCancel={() => setCameraOpen(false)}
        onPhotoCaptured={path => {
          if (!mounted.current) {
            cleanupJournalPhoto(path, 'An unused photo could not be removed.');
            return;
          }
          changePhoto(path);
          setCameraOpen(false);
        }}
      />
    );
  }

  return (
    <AppLayout edges={['left', 'right']} style={styles.screen} scroll keyboardAware contentContainerStyle={styles.content}>
        <Text accessibilityRole="header" style={styles.title}>
          {entry ? 'Edit entry' : 'New entry'}
        </Text>

        <View style={styles.section}>
        <Text style={styles.label}>Recipe</Text>
        {entry && !recipes.some(recipe => recipe.id === entry.recipeId) && (
          <Text style={styles.error}>The original recipe is no longer available. Choose another recipe to save.</Text>
        )}

        {recipes.length === 0 && (
          <View>
            <Text accessibilityRole="alert" style={styles.text}>No recipes are available. Browse the catalogue before saving an entry.</Text>
            {onBrowseRecipes && (
              <Pressable accessibilityRole="button" onPress={onBrowseRecipes} style={styles.linkButton}>
                <Text style={styles.link}>Browse recipes</Text>
              </Pressable>
            )}
          </View>
        )}
        <View style={styles.row}>
          {recipes.map(recipe => (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ selected: recipe.id === recipeId }}
              key={recipe.id}
              onPress={() => setRecipeId(recipe.id)}
              style={[
                styles.choice,
                recipe.id === recipeId && styles.selected,
              ]}
              testID={`recipe-${recipe.id}`}>
              <Text
                style={
                  recipe.id === recipeId
                    ? styles.selectedText
                    : styles.text
                }>
                {recipe.title}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>Rating</Text>

        <View style={styles.row}>
          {RATINGS.map(value => (
            <Pressable
              accessibilityLabel={`${value} out of 5`}
              accessibilityRole="button"
              accessibilityState={{ selected: value === rating }}
              key={value}
              onPress={() => setRating(value)}
              testID={`rating-${value}`}>
              <Text style={[styles.star, value > rating && styles.unselectedStar]}>
                {value <= rating ? '★' : '☆'}
              </Text>
            </Pressable>
          ))}
        </View>
        </View>

        <View style={styles.section}>
        <Text style={styles.label}>Comment</Text>

        <TextInput
              placeholderTextColor={colors.muted}
          accessibilityLabel="Comment"
          multiline
          onChangeText={setComment}
          style={styles.input}
          value={comment}
        />
        </View>

        <View style={styles.section}>
        <Text style={styles.label}>Photo (optional)</Text>
        {photoPath ? (
          <RecipeImage imagePath={photoPath} style={styles.photo} />
        ) : null}

        <View style={styles.row}>
          <Pressable
            accessibilityRole="button"
            disabled={isPickingPhoto}
            onPress={() => setCameraOpen(true)}
            testID="take-photo">
            <Text style={styles.link}>Take photo</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            disabled={isPickingPhoto}
            onPress={() => void choosePhoto()}
            testID="choose-photo">
            <Text style={styles.link}>{isPickingPhoto ? 'Loading photo…' : 'Choose photo'}</Text>
          </Pressable>

          {photoPath ? (
            <Pressable
              accessibilityRole="button"
              disabled={isPickingPhoto}
              onPress={() => changePhoto(null)}
              testID="remove-photo">
              <Text style={styles.error}>Remove photo</Text>
            </Pressable>
          ) : null}
        </View>
        </View>

        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}

        <View style={styles.row}>
          <Pressable
            accessibilityRole="button"
            disabled={isPickingPhoto}
            onPress={cancel}
            style={styles.secondaryButton}
            testID="cancel">
            <Text style={styles.link}>Cancel</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            disabled={isPickingPhoto || !recipes.some(recipe => recipe.id === recipeId)}
            onPress={save}
            style={styles.saveButton}
            testID="save">
            <Text style={styles.saveText}>Save</Text>
          </Pressable>
        </View>
    </AppLayout>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.xl, paddingBottom: spacing.xxxl,
    gap: spacing.md,
  },
  title: {
    color: colors.text,
    ...typography.display,
  },
  section: { ...shadows.card, backgroundColor: colors.surface, borderColor: colors.border,
    borderWidth: 1, borderRadius: radius.xl, padding: spacing.lg, gap: spacing.sm },
  label: {
    color: colors.text,
    ...typography.label,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  choice: {
    borderColor: colors.border,
    borderRadius: radius.pill,
    borderWidth: 1,
    minHeight: touchTarget, justifyContent: 'center', paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
  },
  selected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  text: {
    color: colors.body,
  },
  selectedText: {
    color: colors.onPrimary,
  },
  star: {
    color: colors.primary,
    fontSize: 32,
  },
  unselectedStar: { color: colors.muted },
  input: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    color: colors.text,
    minHeight: 90,
    padding: spacing.md, ...typography.body,
  },
  photo: {
    width: '100%',
    height: 190, borderRadius: radius.lg,
  },
  link: {
    color: colors.primary,
    fontWeight: '600',
  },
  linkButton: {
    alignSelf: 'flex-start',
    minHeight: 48,
    justifyContent: 'center',
  },
  secondaryButton: { minHeight: touchTarget, justifyContent: 'center', paddingHorizontal: spacing.lg,
    borderRadius: radius.pill, backgroundColor: colors.subtle },
  saveButton: { minHeight: touchTarget, justifyContent: 'center', paddingHorizontal: spacing.xl,
    borderRadius: radius.pill, backgroundColor: colors.primary },
  saveText: { ...typography.label, color: colors.onPrimary },
  error: {
    color: colors.danger,
  },
});
