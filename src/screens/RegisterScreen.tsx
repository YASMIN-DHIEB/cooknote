
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../store/useAuthStore';
import type { RegisterErrors, RegisterInput } from '../types/user';
import { validateRegistration } from '../utils/validators';

type Field = {
  key: keyof RegisterInput;
  label: string;
  secure?: boolean;
  keyboard?: 'email-address';
};

const FIELDS: readonly Field[] = [
  { key: 'name', label: 'Name' },
  { key: 'email', label: 'Email', keyboard: 'email-address' },
  { key: 'password', label: 'Password', secure: true },
  { key: 'confirmPassword', label: 'Confirm password', secure: true },
];

const EMPTY_FORM: RegisterInput = {
  name: '',
  email: '',
  password: '',
  confirmPassword: '',
};

export function RegisterScreen() {
  const [form, setForm] = useState<RegisterInput>(EMPTY_FORM);
  const [errors, setErrors] = useState<RegisterErrors>({});
  const register = useAuthStore(state => state.register);
  const status = useAuthStore(state => state.status);
  const storeError = useAuthStore(state => state.error);
  const isLoading = status === 'loading';

  const updateField = (key: keyof RegisterInput, value: string) => {
    setForm(current => ({ ...current, [key]: value }));
    setErrors(current => ({ ...current, [key]: undefined }));
  };

  const submit = async () => {
    const fieldErrors = validateRegistration(form);
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length === 0) {
      await register(form);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Create an account</Text>

        {FIELDS.map(field => (
          <View key={field.key} style={styles.field}>
            <Text style={styles.label}>{field.label}</Text>
            <TextInput
              accessibilityLabel={field.label}
              autoCapitalize={field.key === 'name' ? 'words' : 'none'}
              keyboardType={field.keyboard}
              onChangeText={value => updateField(field.key, value)}
              secureTextEntry={field.secure}
              style={styles.input}
              value={form[field.key]}
            />
            {errors[field.key] ? (
              <Text style={styles.error}>{errors[field.key]}</Text>
            ) : null}
          </View>
        ))}

        {storeError ? <Text style={styles.error}>{storeError}</Text> : null}

        <Pressable
          accessibilityRole="button"
          disabled={isLoading}
          onPress={submit}
          style={styles.button}>
          {isLoading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.buttonText}>Register</Text>
          )}
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFD' },
  container: { flexGrow: 1, justifyContent: 'center', padding: 24, gap: 12 },
  title: { color: '#141C30', fontSize: 28, fontWeight: '700' },
  field: { gap: 4 },
  label: { color: '#141C30', fontSize: 15, fontWeight: '600' },
  input: {
    backgroundColor: '#FFFFFF',
    borderColor: '#D9DFE8',
    borderRadius: 10,
    borderWidth: 1,
    color: '#141C30',
    padding: 12,
  },
  error: { color: '#B42318' },
  button: {
    alignItems: 'center',
    backgroundColor: '#2563EB',
    borderRadius: 8,
    padding: 14,
  },
  buttonText: { color: '#FFFFFF', fontWeight: '700' },
});
