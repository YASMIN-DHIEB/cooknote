import type { ThemeColors } from '../../theme';
import { useTheme, useThemeStyles } from '../../theme/ThemeContext';
import { StyleSheet, TextInput, type TextInputProps } from 'react-native';
import { radius, spacing, touchTarget, typography } from '../../theme';

export function AppTextInput({ style, ...props }: TextInputProps) {
  const { colors } = useTheme();
  const styles = useThemeStyles(createStyles);

  return <TextInput placeholderTextColor={colors.muted} {...props} style={[styles.input, style]} />;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  input: {
    ...typography.body, minHeight: touchTarget, padding: spacing.md,
    backgroundColor: colors.surfaceRaised, borderColor: colors.border,
    borderWidth: 1, borderRadius: radius.lg, color: colors.text,
  },
});
