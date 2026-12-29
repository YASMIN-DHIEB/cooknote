import type { ThemeColors } from '../../theme';
import { useTheme, useThemeStyles } from '../../theme/ThemeContext';
import { ActivityIndicator, Pressable, StyleSheet, Text, type PressableProps } from 'react-native';
import { radius, spacing, touchTarget, typography } from '../../theme';

type Props = Omit<PressableProps, 'children' | 'style'> & {
  label: string;
  variant?: 'primary' | 'link';
  loading?: boolean;
};

export function AppButton({ label, variant = 'primary', loading = false, disabled, ...props }: Props) {
  const { colors } = useTheme();
  const styles = useThemeStyles(createStyles);

  const inactive = disabled || loading;
  return (
    <Pressable {...props} accessibilityRole="button" accessibilityLabel={props.accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!inactive, busy: loading }} disabled={inactive}
      style={({ pressed }) => [styles.base, variant === 'primary' && styles.primary, (inactive || pressed) && styles.dim]}>
      {loading ? <ActivityIndicator color={variant === 'primary' ? colors.onPrimary : colors.primary} /> : (
        <Text style={[styles.label, variant === 'primary' ? styles.primaryText : styles.linkText]}>{label}</Text>
      )}
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  base: { minHeight: touchTarget, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg },
  primary: { backgroundColor: colors.primary, borderRadius: radius.pill },
  label: { ...typography.label },
  primaryText: { color: colors.onPrimary },
  linkText: { color: colors.primary },
  dim: { opacity: 0.7 },
});
