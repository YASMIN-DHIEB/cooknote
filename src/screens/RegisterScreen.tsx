import type { ThemeColors } from '../theme';
import { useThemeStyles } from '../theme/ThemeContext';

import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AppLayout } from '../components/templates/AppLayout';
import { AppButton } from '../components/atoms/AppButton';
import { AppTextInput } from '../components/atoms/AppTextInput';
import { AppText } from '../components/atoms/AppText';
import { spacing, touchTarget } from '../theme';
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

type RegisterScreenProps = {
  onLogin: () => void;
};

export function RegisterScreen({ onLogin }: RegisterScreenProps) {
  const styles = useThemeStyles(createStyles);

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
    <AppLayout>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled">
        <AppText variant="heading" accessibilityRole="header">Create an account</AppText>
        {FIELDS.map(field => (
          <View key={field.key} style={styles.field}>
            <Text style={styles.label}>{field.label}</Text>
            <AppTextInput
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
        <AppButton label="Register" loading={isLoading} onPress={submit} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to log in"
          onPress={onLogin}
          style={styles.linkButton}>
          <Text style={styles.link}>Back to log in</Text>
        </Pressable>
      </ScrollView>
    </AppLayout>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  container: { flexGrow: 1, justifyContent: 'center', padding: spacing.xxl, gap: spacing.md },
  field: { gap: 4 },
  label: { color: colors.text, fontSize: 15, fontWeight: '600' },
  input: {
    minHeight: 48,
  },
  error: { color: colors.danger },
  link: { color: colors.primary, fontWeight: '600' },
  linkButton: { alignItems: 'center', justifyContent: 'center', minHeight: touchTarget },
});
