import type { ThemeColors } from '../theme';
import { useThemeStyles } from '../theme/ThemeContext';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  SectionList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AppLayout } from '../components/templates/AppLayout';

import { EditShoppingItemModal } from '../components/organisms/EditShoppingItemModal';
import {
  useShoppingItems,
  useShoppingProgress,
  useShoppingStore,
} from '../store/useShoppingStore';
import type { ShoppingItem } from '../types/shopping';
import { persistenceErrorMessage, runPersistedAction } from '../store/runPersistedAction';
import { radius, shadows, spacing, touchTarget, typography } from '../theme';

type Section = { recipeId: string; title: string; data: ShoppingItem[] };

function groupByRecipe(items: readonly ShoppingItem[]): Section[] {
  const sections = new Map<string, Section>();
  for (const item of items) {
    const section = sections.get(item.recipeId) ?? {
      recipeId: item.recipeId,
      title: item.recipeTitle,
      data: [],
    };
    section.data.push(item);
    sections.set(item.recipeId, section);
  }
  return [...sections.values()];
}

export function ShoppingListScreen() {
  const styles = useThemeStyles(createStyles);

  const items = useShoppingItems();
  const { bought, total } = useShoppingProgress();
  const toggleItem = useShoppingStore(state => state.toggleItem);
  const updateItem = useShoppingStore(state => state.updateItem);
  const removeItem = useShoppingStore(state => state.removeItem);
  const removeChecked = useShoppingStore(state => state.removeChecked);
  const clear = useShoppingStore(state => state.clear);
  const [edited, setEdited] = useState<ShoppingItem | null>(null);
  const sections = useMemo(() => groupByRecipe(items), [items]);

  const perform = (action: () => void) => {
    try {
      runPersistedAction(useShoppingStore, action);
    } catch (error) {
      Alert.alert('Shopping list not updated', persistenceErrorMessage(error));
    }
  };

  const confirmClear = () =>
    Alert.alert('Clear the list?', 'All items will be deleted.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: () => perform(clear) },
    ]);

  return (
    <AppLayout edges={['left', 'right']} style={styles.screen}>
      <Text style={styles.title}>Shopping list</Text>
      <Text style={styles.counter}>{`${bought} / ${total} items bought`}</Text>

      <SectionList
        sections={sections}
        contentContainerStyle={styles.listContent}
        keyExtractor={item => item.id}
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <Text accessible={false} importantForAccessibility="no" style={styles.emptyIcon}>☷</Text>
            <Text style={styles.emptyTitle}>Your list is empty.</Text>
            <Text style={styles.emptyHint}>Add ingredients from a recipe’s details to start shopping.</Text>
          </View>
        }
        renderSectionHeader={({ section }) => (
          <Text style={styles.section}>{section.title}</Text>
        )}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: item.checked }}
              onPress={() => perform(() => toggleItem(item.id))}
              style={[styles.name, item.checked && styles.checkedName]}
              testID={`toggle-${item.id}`}>
              <Text style={[styles.text, item.checked && styles.checked]}>
                {`${item.checked ? '☑' : '☐'} ${item.name} – ${item.quantity} ${
                  item.unit
                }`}
              </Text>
            </Pressable>
            <View style={styles.itemActions}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setEdited(item)}
              style={styles.action}
              testID={`edit-${item.id}`}>
              <Text style={styles.link}>Edit</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => perform(() => removeItem(item.id))}
              style={styles.action}
              testID={`delete-${item.id}`}>
              <Text style={styles.danger}>Delete</Text>
            </Pressable>
            </View>
          </View>
        )}
      />

      {total > 0 ? (
        <View style={styles.footer}>
          <Pressable
            accessibilityRole="button"
            onPress={() => perform(removeChecked)}
            style={styles.action}
            testID="remove-checked">
            <Text style={styles.link}>Remove checked</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={confirmClear}
            style={styles.action}
            testID="clear-list">
            <Text style={styles.danger}>Clear all</Text>
          </Pressable>
        </View>
      ) : null}

      {edited ? (
        <EditShoppingItemModal
          item={edited}
          onClose={() => setEdited(null)}
          onSave={changes => runPersistedAction(useShoppingStore, () => updateItem(edited.id, changes))}
        />
      ) : null}
    </AppLayout>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  screen: { padding: spacing.xl },
  title: { ...typography.display, color: colors.text },
  counter: { ...typography.label, color: colors.primary, alignSelf: 'flex-start',
    backgroundColor: colors.accentSurface, borderRadius: radius.pill, paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm, marginVertical: spacing.md },
  listContent: { paddingBottom: spacing.lg },
  section: { ...typography.title, color: colors.text, backgroundColor: colors.accentSurface,
    borderRadius: radius.lg, padding: spacing.md, marginTop: spacing.md, marginBottom: spacing.sm },
  row: {
    ...shadows.card, backgroundColor: colors.surface, borderColor: colors.border,
    borderWidth: 1, borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.sm,
  },
  name: { minHeight: touchTarget, justifyContent: 'center', backgroundColor: colors.subtle,
    borderRadius: radius.md, paddingHorizontal: spacing.md },
  checkedName: { backgroundColor: colors.surfaceRaised },
  text: { ...typography.body, color: colors.text },
  checked: { textDecorationLine: 'line-through', color: colors.muted },
  itemActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.lg },
  action: { minHeight: touchTarget, justifyContent: 'center', paddingHorizontal: spacing.sm },
  link: { color: colors.primary, fontWeight: '600' },
  danger: { color: colors.danger, fontWeight: '600' },
  emptyCard: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1,
    borderRadius: radius.xl, padding: spacing.xxl, alignItems: 'center', gap: spacing.sm },
  emptyIcon: { color: colors.primary, fontSize: 36 },
  emptyTitle: { ...typography.title, color: colors.text },
  emptyHint: { ...typography.body, color: colors.muted, textAlign: 'center' },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: spacing.sm, minHeight: touchTarget, alignItems: 'center',
  },
});
