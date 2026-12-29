import type { ThemeColors } from '../theme';
import { useThemeStyles } from '../theme/ThemeContext';

import React from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { AppLayout } from '../components/templates/AppLayout';
import { RecipeImage } from '../components/atoms/RecipeImage';
import { radius, shadows, spacing, touchTarget, typography } from '../theme';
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
      <Text accessibilityRole="header" style={styles.title}>Cooking journal</Text>
      {average !== null ? (
        <Text style={styles.average}>{`Average rating: ${average.toFixed(
          1,
        )} / 5`}</Text>
      ) : null}

      <FlatList
        data={entries}
        keyExtractor={entry => entry.id}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <Text accessible={false} importantForAccessibility="no" style={styles.emptyIcon}>✎</Text>
            <Text style={styles.name}>No entries yet.</Text>
            <Text style={styles.text}>Record a meal and your rating in a new entry.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => onSelect(item.id)}
            style={styles.card}
            testID={`entry-${item.id}`}>
            {item.photoPath && <RecipeImage imagePath={item.photoPath} style={styles.photo} />}
            <View style={styles.cardContent}>
            <Text style={styles.name}>{item.recipeTitle}</Text>
            <Text style={styles.text}>
              {`${new Date(item.date).toLocaleDateString()} · ${
                item.rating
              } / 5`}
            </Text>
            </View>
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
        <Pressable accessibilityRole="button" onPress={onScan} style={styles.secondaryButton}>
          <Text style={styles.secondaryText}>Scan recipe QR</Text>
        </Pressable>
      )}
    </AppLayout>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  screen: { padding: spacing.xl, gap: spacing.md },
  title: { color: colors.text, ...typography.display },
  average: { ...typography.label, color: colors.primary, alignSelf: 'flex-start',
    backgroundColor: colors.accentSurface, borderRadius: radius.pill, padding: spacing.sm },
  listContent: { paddingBottom: spacing.sm },
  card: {
    ...shadows.card, flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderColor: colors.border, borderWidth: 1,
    padding: spacing.md, marginBottom: spacing.md,
  },
  photo: { width: 84, height: 84, borderRadius: radius.lg },
  cardContent: { flex: 1, gap: spacing.xs },
  name: { ...typography.title, color: colors.text, fontSize: 19 },
  text: { ...typography.body, color: colors.body },
  emptyCard: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1,
    borderRadius: radius.xl, alignItems: 'center', padding: spacing.xxl, gap: spacing.sm },
  emptyIcon: { color: colors.primary, fontSize: 36 },
  button: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: radius.pill, minHeight: touchTarget, justifyContent: 'center', padding: spacing.md,
  },
  buttonText: { color: colors.onPrimary, fontWeight: '700' },
  secondaryButton: { alignItems: 'center', justifyContent: 'center', minHeight: touchTarget,
    borderRadius: radius.pill, borderColor: colors.border, borderWidth: 1, backgroundColor: colors.surface },
  secondaryText: { ...typography.label, color: colors.primary },
});
