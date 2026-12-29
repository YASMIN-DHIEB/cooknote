import { radius, shadows, spacing, touchTarget, typography, type ThemeColors } from '../theme';
import { useThemeStyles } from '../theme/ThemeContext';

import React from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { AppLayout } from '../components/templates/AppLayout';
import { RecipeImage } from '../components/atoms/RecipeImage';
import { cleanupJournalPhoto, protectUnconfirmedPhoto } from '../services/journalPhotoCleanup';
import { PersistedActionError, persistenceErrorMessage, runPersistedAction } from '../store/runPersistedAction';
import { useJournalEntries, useJournalStore } from '../store/useJournalStore';
import type { JournalEntry } from '../types/journal';
import { FeedbackState } from '../components/molecules/FeedbackState';

type Props = {
  entryId: string;
  onEdit: (entry: JournalEntry) => void;
  onDeleted: () => void;
  onViewRecipe?: () => void;
  associationStatus?: 'loading' | 'error';
  onRetryRecipes?: () => void;
};

export function JournalDetailScreen({ entryId, onEdit, onDeleted, onViewRecipe, associationStatus, onRetryRecipes }: Props) {
  const styles = useThemeStyles(createStyles);

  const entry = useJournalEntries().find(item => item.id === entryId);
  const removeEntry = useJournalStore(state => state.removeEntry);

  if (!entry) {
    return (
      <AppLayout edges={['left', 'right']} style={styles.screen}>
        <Text style={styles.text}>This entry no longer exists.</Text>
      </AppLayout>
    );
  }

  const remove = () => {
    try {
      if (!runPersistedAction(useJournalStore, () => removeEntry(entry.id))) {
        Alert.alert('Entry not deleted', 'This entry is no longer available.');
        return;
      }
    } catch (error) {
      if (error instanceof PersistedActionError && error.rollbackUnconfirmed) {
        protectUnconfirmedPhoto(entry.photoPath);
      }
      Alert.alert('Entry not deleted', persistenceErrorMessage(error));
      return;
    }
    onDeleted();
    cleanupJournalPhoto(entry.photoPath, 'The entry was deleted, but its photo could not be removed.');
  };

  const confirmRemove = () =>
    Alert.alert('Delete this entry?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: remove },
    ]);

  return (
    <AppLayout edges={['left', 'right']} style={styles.screen} scroll contentContainerStyle={styles.content}>
        <Text accessibilityRole="header" style={styles.title}>{entry.recipeTitle}</Text>
        <View style={styles.panel}>
        <Text style={styles.text}>
          {new Date(entry.date).toLocaleDateString()}
        </Text>
        <Text style={styles.text}>{`Rating: ${entry.rating} / 5`}</Text>
        {entry.photoPath ? (
          <RecipeImage imagePath={entry.photoPath} style={styles.photo} variant="hero" />
        ) : null}
        <Text style={styles.text}>{entry.comment || 'No comment.'}</Text>
        </View>
        {onViewRecipe ? (
          <Pressable accessibilityRole="button" onPress={onViewRecipe} style={styles.action}>
            <Text style={styles.link}>View recipe</Text>
          </Pressable>
        ) : associationStatus === 'loading' ? (
          <Text style={styles.text}>Loading the associated recipe…</Text>
        ) : associationStatus === 'error' ? (
          <FeedbackState message="The associated recipe couldn’t be loaded. Your journal entry is still available."
            {...(onRetryRecipes ? { actionLabel: 'Try again', onAction: onRetryRecipes } : {})} />
        ) : <Text style={styles.text}>The associated recipe is no longer available.</Text>}

        <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          onPress={() => onEdit(entry)}
          testID="edit-entry" style={styles.action}>
          <Text style={styles.link}>Edit</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={confirmRemove}
          testID="delete-entry" style={styles.action}>
          <Text style={styles.danger}>Delete</Text>
        </Pressable>
        </View>
    </AppLayout>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.xl, gap: spacing.md, paddingBottom: spacing.xxxl },
  title: { ...typography.display, color: colors.text },
  panel: { ...shadows.card, backgroundColor: colors.surface, borderColor: colors.border,
    borderWidth: 1, borderRadius: radius.xl, padding: spacing.lg, gap: spacing.md },
  text: { ...typography.body, color: colors.body },
  photo: { width: '100%', height: 240, borderRadius: radius.lg },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  action: { minHeight: touchTarget, justifyContent: 'center', paddingHorizontal: spacing.lg,
    backgroundColor: colors.subtle, borderRadius: radius.pill },
  link: { color: colors.primary, fontWeight: '600' },
  danger: { color: colors.danger, fontWeight: '600' },
});
