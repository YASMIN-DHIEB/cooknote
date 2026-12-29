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
        keyExtractor={item => item.id}
        ListEmptyComponent={
          <Text style={styles.text}>Your list is empty.</Text>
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
              style={styles.name}
              testID={`toggle-${item.id}`}>
              <Text style={[styles.text, item.checked && styles.checked]}>
                {`${item.checked ? '☑' : '☐'} ${item.name} – ${item.quantity} ${
                  item.unit
                }`}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => setEdited(item)}
              testID={`edit-${item.id}`}>
              <Text style={styles.link}>Edit</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => perform(() => removeItem(item.id))}
              testID={`delete-${item.id}`}>
              <Text style={styles.danger}>Delete</Text>
            </Pressable>
          </View>
        )}
      />

      {total > 0 ? (
        <View style={styles.footer}>
          <Pressable
            accessibilityRole="button"
            onPress={() => perform(removeChecked)}
            testID="remove-checked">
            <Text style={styles.link}>Remove checked</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={confirmClear}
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
  screen: { padding: 20 },
  title: { color: colors.text, fontSize: 28, fontWeight: '700' },
  counter: { color: colors.body, marginVertical: 8 },
  section: { color: colors.text, fontSize: 18, fontWeight: '700', marginTop: 16 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingVertical: 10,
  },
  name: { flex: 1 },
  text: { color: colors.text },
  checked: { textDecorationLine: 'line-through', opacity: 0.5 },
  link: { color: colors.primary, fontWeight: '600' },
  danger: { color: colors.danger, fontWeight: '600' },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 12,
  },
});
