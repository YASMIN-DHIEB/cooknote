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
import { radius, shadows, spacing, touchTarget, typography } from '../../theme';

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
  const quantityValue = Number(quantity.replace(',', '.'));
  const canAdjust = Number.isFinite(quantityValue) && quantityValue > 0;
  const adjustQuantity = (change: number) => {
    if (canAdjust && quantityValue + change > 0) setQuantity(String(quantityValue + change));
  };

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
          <Text accessibilityRole="header" style={styles.title}>Edit shopping item</Text>
          <Text style={styles.label}>Name</Text>
          <TextInput
              placeholderTextColor={colors.muted}
            accessibilityLabel="Name"
            onChangeText={setName}
            style={styles.input}
            value={name}
          />
          <Text style={styles.label}>Quantity</Text>
          <View style={styles.quantityRow}>
          <Pressable accessibilityRole="button" accessibilityLabel="Decrease quantity"
            accessibilityState={{ disabled: !canAdjust || quantityValue <= 1 }} disabled={!canAdjust || quantityValue <= 1}
            onPress={() => adjustQuantity(-1)} style={styles.stepButton}>
            <Text style={styles.link}>−</Text>
          </Pressable>
          <TextInput
              placeholderTextColor={colors.muted}
            accessibilityLabel="Quantity"
            keyboardType="decimal-pad"
            onChangeText={setQuantity}
            style={[styles.input, styles.quantityInput]}
            value={quantity}
          />
          <Pressable accessibilityRole="button" accessibilityLabel="Increase quantity"
            accessibilityState={{ disabled: !canAdjust }} disabled={!canAdjust}
            onPress={() => adjustQuantity(1)} style={styles.stepButton}>
            <Text style={styles.link}>+</Text>
          </Pressable>
          </View>
          <Text style={styles.label}>Unit</Text>
          <TextInput
              placeholderTextColor={colors.muted}
            accessibilityLabel="Unit"
            onChangeText={setUnit}
            style={styles.input}
            value={unit}
          />
          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              onPress={onClose}
              style={styles.cancel}
              testID="cancel-edit">
              <Text style={styles.link}>Cancel</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={save}
              style={styles.save}
              testID="save-edit">
              <Text style={styles.saveText}>Save</Text>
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
  card: { ...shadows.raised, backgroundColor: colors.surface, borderRadius: radius.xl,
    borderColor: colors.border, borderWidth: 1, padding: spacing.lg, gap: spacing.sm },
  title: { ...typography.title, color: colors.text },
  label: { ...typography.label, color: colors.body },
  input: {
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.lg,
    borderWidth: 1,
    color: colors.text,
    minHeight: touchTarget, paddingHorizontal: spacing.md,
  },
  quantityRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  quantityInput: { flex: 1, textAlign: 'center' },
  stepButton: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center',
    borderRadius: radius.pill, backgroundColor: colors.subtle },
  error: { color: colors.danger },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm, marginTop: spacing.sm },
  cancel: { minHeight: touchTarget, justifyContent: 'center', paddingHorizontal: spacing.lg },
  save: { minHeight: touchTarget, justifyContent: 'center', paddingHorizontal: spacing.lg,
    backgroundColor: colors.primary, borderRadius: radius.pill },
  saveText: { ...typography.label, color: colors.onPrimary },
  link: { color: colors.primary, fontWeight: '600' },
});
