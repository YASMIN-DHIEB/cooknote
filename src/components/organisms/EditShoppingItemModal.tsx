import type { ThemeColors } from '../../theme';
import { useTheme, useThemeStyles } from '../../theme/ThemeContext';
﻿import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { ShoppingItem, ShoppingItemChanges } from '../../types/shopping';
import { persistenceErrorMessage } from '../../store/runPersistedAction';

type Props = {
  item: ShoppingItem;
  onSave: (changes: ShoppingItemChanges) => void;
  onClose: () => void;
};

export function EditShoppingItemModal({ item, onSave, onClose }: Props) {
  const { colors } = useTheme();
  const styles = useThemeStyles(createStyles);

  const [name, setName] = useState(item.name);
  const [quantity, setQuantity] = useState(String(item.quantity));
  const [unit, setUnit] = useState(item.unit);
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    const amount = Number(quantity.replace(',', '.'));
    if (!name.trim() || !Number.isFinite(amount) || amount <= 0) {
      setError('Enter a name and a quantity greater than 0.');
      return;
    }
    try {
      onSave({ name: name.trim(), quantity: amount, unit: unit.trim() });
    } catch (failure) {
      setError(persistenceErrorMessage(failure));
      return;
    }
    onClose();
  };

  return (
    <Modal animationType="slide" onRequestClose={onClose} transparent>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <TextInput
              placeholderTextColor={colors.muted}
            accessibilityLabel="Name"
            onChangeText={setName}
            style={styles.input}
            value={name}
          />
          <TextInput
              placeholderTextColor={colors.muted}
            accessibilityLabel="Quantity"
            keyboardType="decimal-pad"
            onChangeText={setQuantity}
            style={styles.input}
            value={quantity}
          />
          <TextInput
              placeholderTextColor={colors.muted}
            accessibilityLabel="Unit"
            onChangeText={setUnit}
            style={styles.input}
            value={unit}
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              onPress={onClose}
              testID="cancel-edit">
              <Text style={styles.link}>Cancel</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={save}
              testID="save-edit">
              <Text style={styles.link}>Save</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
    backgroundColor: '#00000066',
  },
  card: { backgroundColor: colors.surface, borderRadius: 12, padding: 16, gap: 12 },
  input: {
    borderColor: colors.border,
    borderRadius: 10,
    borderWidth: 1,
    color: colors.text,
    padding: 12,
  },
  error: { color: colors.danger },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 24 },
  link: { color: colors.primary, fontWeight: '600' },
});
