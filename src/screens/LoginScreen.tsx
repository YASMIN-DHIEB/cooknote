import type { ThemeColors } from '../theme';
import { useThemeStyles } from '../theme/ThemeContext';

import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
} from 'react-native';
import { AppLayout } from '../components/templates/AppLayout';
import { AppButton } from '../components/atoms/AppButton';
import { AppTextInput } from '../components/atoms/AppTextInput';
import { AppText } from '../components/atoms/AppText';
import { spacing, touchTarget } from '../theme';
import { useAuthStore } from '../store/useAuthStore';

type LoginScreenProps = {
  onRegister: () => void;
  onContinueAsGuest?: () => void;
};

export function LoginScreen({ onRegister, onContinueAsGuest }: LoginScreenProps) {
  const styles = useThemeStyles(createStyles);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isPasswordVisible, setPasswordVisible] = useState(false);

  const login = useAuthStore(state => state.login);
  const status = useAuthStore(state => state.status);
  const error = useAuthStore(state => state.error);
  const isLoading = status === 'loading';

  const handleLogin = async () => {
    const success = await login(email, password);

    if (success) {
      Alert.alert('Success', 'Login successful!');
    }
  };

  return (
    <AppLayout>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled">
        <AppText variant="heading" accessibilityRole="header">Log in</AppText>

        <Text style={styles.label}>Email</Text>
        <AppTextInput
          accessibilityLabel="Email"
          autoCapitalize="none"
          keyboardType="email-address"
          onChangeText={setEmail}
          style={styles.input}
          value={email}
        />

        <Text style={styles.label}>Password</Text>
        <AppTextInput
          accessibilityLabel="Password"
          autoCapitalize="none"
          onChangeText={setPassword}
          secureTextEntry={!isPasswordVisible}
          style={styles.input}
          value={password}
        />

        <Pressable
            accessibilityRole="button"
            testID="toggle-password"
            onPress={() => setPasswordVisible(visible => !visible)}>
            <Text style={styles.link}>
                {isPasswordVisible ? 'Hide password' : 'Show password'}
            </Text>
        </Pressable>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <AppButton testID="login-button" label="Log in" loading={isLoading} onPress={handleLogin} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Create an account"
          onPress={onRegister}
          style={styles.linkButton}>
          <Text style={styles.link}>Create an account</Text>
        </Pressable>
        {onContinueAsGuest && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Continue as Guest"
            onPress={onContinueAsGuest}
            style={styles.linkButton}>
            <Text style={styles.link}>Continue as Guest</Text>
          </Pressable>
        )}
      </ScrollView>
    </AppLayout>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  container: { flexGrow: 1, justifyContent: 'center', padding: spacing.xxl, gap: spacing.md },
  label: { color: colors.text, fontSize: 15, fontWeight: '600' },
  input: {
    minHeight: 48,
  },
  link: { color: colors.primary, fontWeight: '600' },
  linkButton: { alignItems: 'center', justifyContent: 'center', minHeight: touchTarget },
  error: { color: colors.danger },
});
