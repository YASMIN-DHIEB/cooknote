
import React from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RecipeImage } from '../components/atoms/RecipeImage';
import { deleteRecipeImage } from '../services/recipeImageService';
import { useJournalEntries, useJournalStore } from '../store/useJournalStore';
import type { JournalEntry } from '../types/journal';

type Props = {
  entryId: string;
  onEdit: (entry: JournalEntry) => void;
  onDeleted: () => void;
};

export function JournalDetailScreen({ entryId, onEdit, onDeleted }: Props) {
  const entry = useJournalEntries().find(item => item.id === entryId);
  const removeEntry = useJournalStore(state => state.removeEntry);

  if (!entry) {
    return (
      <SafeAreaView style={styles.screen}>
        <Text style={styles.text}>This entry no longer exists.</Text>
      </SafeAreaView>
    );
  }

  const remove = () => {
    if (removeEntry(entry.id)) {
      deleteRecipeImage(entry.photoPath).catch(() => undefined);
      onDeleted();
    }
  };

  const confirmRemove = () =>
    Alert.alert('Delete this entry?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: remove },
    ]);

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{entry.recipeTitle}</Text>
        <Text style={styles.text}>
          {new Date(entry.date).toLocaleDateString()}
        </Text>
        <Text style={styles.text}>{`Rating: ${entry.rating} / 5`}</Text>
        {entry.photoPath ? (
          <RecipeImage imagePath={entry.photoPath} style={styles.photo} />
        ) : null}
        <Text style={styles.text}>{entry.comment || 'No comment.'}</Text>

        <Pressable
          accessibilityRole="button"
          onPress={() => onEdit(entry)}
          testID="edit-entry">
          <Text style={styles.link}>Edit</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={confirmRemove}
          testID="delete-entry">
          <Text style={styles.danger}>Delete</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFD' },
  content: { padding: 20, gap: 12 },
  title: { color: '#141C30', fontSize: 28, fontWeight: '700' },
  text: { color: '#354052' },
  photo: { width: '100%', height: 220 },
  link: { color: '#2563EB', fontWeight: '600' },
  danger: { color: '#B42318', fontWeight: '600' },
});
