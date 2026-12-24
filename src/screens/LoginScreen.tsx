
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../store/useAuthStore';

export function LoginScreen() {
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
    <SafeAreaView style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Log in</Text>

        <Text style={styles.label}>Email</Text>
        <TextInput
          accessibilityLabel="Email"
          autoCapitalize="none"
          keyboardType="email-address"
          onChangeText={setEmail}
          style={styles.input}
          value={email}
        />

        <Text style={styles.label}>Password</Text>
        <TextInput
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

        <Pressable
          testID="login-button"
          accessibilityRole="button"
          disabled={isLoading}
          onPress={handleLogin}
          style={styles.button}>
          {isLoading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.buttonText}>Log in</Text>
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
  label: { color: '#141C30', fontSize: 15, fontWeight: '600' },
  input: {
    backgroundColor: '#FFFFFF',
    borderColor: '#D9DFE8',
    borderRadius: 10,
    borderWidth: 1,
    color: '#141C30',
    padding: 12,
  },
  link: { color: '#2563EB', fontWeight: '600' },
  error: { color: '#B42318' },
  button: {
    alignItems: 'center',
    backgroundColor: '#2563EB',
    borderRadius: 8,
    padding: 14,
  },
  buttonText: { color: '#FFFFFF', fontWeight: '700' },
});
