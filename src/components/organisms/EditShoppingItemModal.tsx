import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { ShoppingItem, ShoppingItemChanges } from '../../types/shopping';

type Props = {
  item: ShoppingItem;
  onSave: (changes: ShoppingItemChanges) => void;
  onClose: () => void;
};

export function EditShoppingItemModal({ item, onSave, onClose }: Props) {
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
    onSave({ name: name.trim(), quantity: amount, unit: unit.trim() });
    onClose();
  };

  return (
    <Modal animationType="slide" onRequestClose={onClose} transparent>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <TextInput
            accessibilityLabel="Name"
            onChangeText={setName}
            style={styles.input}
            value={name}
          />
          <TextInput
            accessibilityLabel="Quantity"
            keyboardType="decimal-pad"
            onChangeText={setQuantity}
            style={styles.input}
            value={quantity}
          />
          <TextInput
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

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
    backgroundColor: '#00000066',
  },
  card: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 16, gap: 12 },
  input: {
    borderColor: '#D9DFE8',
    borderRadius: 10,
    borderWidth: 1,
    color: '#141C30',
    padding: 12,
  },
  error: { color: '#B42318' },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 24 },
  link: { color: '#2563EB', fontWeight: '600' },
});