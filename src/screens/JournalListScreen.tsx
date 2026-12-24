
import React from 'react';
import { FlatList, Pressable, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAverageRating, useJournalEntries } from '../store/useJournalStore';

type Props = {
  onAdd: () => void;
  onSelect: (entryId: string) => void;
};

export function JournalListScreen({ onAdd, onSelect }: Props) {
  const entries = useJournalEntries();
  const average = useAverageRating();

  return (
    <SafeAreaView style={styles.screen}>
      <Text style={styles.title}>Cooking journal</Text>
      {average !== null ? (
        <Text style={styles.text}>{`Average rating: ${average.toFixed(
          1,
        )} / 5`}</Text>
      ) : null}

      <FlatList
        data={entries}
        keyExtractor={entry => entry.id}
        ListEmptyComponent={<Text style={styles.text}>No entries yet.</Text>}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => onSelect(item.id)}
            style={styles.card}
            testID={`entry-${item.id}`}>
            <Text style={styles.name}>{item.recipeTitle}</Text>
            <Text style={styles.text}>
              {`${new Date(item.date).toLocaleDateString()} · ${
                item.rating
              } / 5`}
            </Text>
          </Pressable>
        )}
      />

      <Pressable
        accessibilityRole="button"
        onPress={onAdd}
        style={styles.button}
        testID="add-entry">
        <Text style={styles.buttonText}>New entry</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFD', padding: 20, gap: 12 },
  title: { color: '#141C30', fontSize: 28, fontWeight: '700' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
  },
  name: { color: '#141C30', fontSize: 17, fontWeight: '600' },
  text: { color: '#354052' },
  button: {
    alignItems: 'center',
    backgroundColor: '#2563EB',
    borderRadius: 8,
    padding: 14,
  },
  buttonText: { color: '#FFFFFF', fontWeight: '700' },
});
