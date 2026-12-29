import type { ThemeColors } from '../theme';
import { useThemeStyles } from '../theme/ThemeContext';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../store/useAuthStore';

export function PrivateHomeScreen() {
  const styles = useThemeStyles(createStyles);

  const user = useAuthStore(state => state.users.find(item => item.id === state.currentUserId));
  const logout = useAuthStore(state => state.logout);

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.content}>
        <Text style={styles.title}>Welcome to CookNote</Text>
        {user ? <Text style={styles.text}>{user.name} · {user.email}</Text> : null}
        <Pressable accessibilityRole="button" onPress={logout} style={styles.button}>
          <Text style={styles.buttonText}>Log out</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flex: 1, justifyContent: 'center', padding: 24, gap: 12 },
  title: { color: colors.text, fontSize: 28, fontWeight: '700' },
  text: { color: colors.body, fontSize: 16 },
  button: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: 8, padding: 14 },
  buttonText: { color: colors.onPrimary, fontWeight: '600' },
});
