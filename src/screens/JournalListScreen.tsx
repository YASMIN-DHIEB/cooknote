import type { ThemeColors } from '../theme';
import { useThemeStyles } from '../theme/ThemeContext';

import React from 'react';
import { FlatList, Pressable, StyleSheet, Text } from 'react-native';
import { AppLayout } from '../components/templates/AppLayout';
import { radius, spacing, typography } from '../theme';
import { useAverageRating, useJournalEntries } from '../store/useJournalStore';

type Props = {
  onAdd: () => void;
  onSelect: (entryId: string) => void;
  onScan?: () => void;
};

export function JournalListScreen({ onAdd, onSelect, onScan }: Props) {
  const styles = useThemeStyles(createStyles);

  const entries = useJournalEntries();
  const average = useAverageRating();

  return (
    <AppLayout style={styles.screen}>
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
      {onScan && (
        <Pressable accessibilityRole="button" onPress={onScan} style={styles.button}>
          <Text style={styles.buttonText}>Scan recipe QR</Text>
        </Pressable>
      )}
    </AppLayout>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  screen: { padding: spacing.xl, gap: spacing.md },
  title: { color: colors.text, ...typography.heading },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 14,
    marginBottom: 10,
  },
  name: { color: colors.text, fontSize: 17, fontWeight: '600' },
  text: { color: colors.body },
  button: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: radius.sm,
    padding: 14,
  },
  buttonText: { color: colors.onPrimary, fontWeight: '700' },
});
