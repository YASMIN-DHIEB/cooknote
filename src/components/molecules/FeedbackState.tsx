import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { AppButton } from '../atoms/AppButton';
import { AppText } from '../atoms/AppText';
import { spacing } from '../../theme';
import { useTheme } from '../../theme/ThemeContext';

type Props = {
  message: string;
  loading?: boolean;
  actionLabel?: string;
  actionAccessibilityLabel?: string;
  onAction?: () => void;
};

export function FeedbackState({ message, loading = false, actionLabel, actionAccessibilityLabel, onAction }: Props) {
  const { colors } = useTheme();
  return (
    <View style={styles.container} accessibilityLiveRegion="polite">
      {loading && <ActivityIndicator color={colors.primary} accessibilityLabel={message} />}
      <AppText style={styles.message}>{message}</AppText>
      {actionLabel && onAction && <AppButton label={actionLabel} {...(actionAccessibilityLabel ? { accessibilityLabel: actionAccessibilityLabel } : {})} onPress={onAction} variant="link" />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', padding: spacing.lg, gap: spacing.sm },
  message: { textAlign: 'center' },
});
