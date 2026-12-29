import type { ThemeColors } from '../../theme';
import { useThemeStyles } from '../../theme/ThemeContext';
import { StyleSheet, Text, type TextProps } from 'react-native';
import { typography } from '../../theme';

type Props = TextProps & { variant?: 'display' | 'heading' | 'title' | 'label' | 'body' | 'caption' };

export function AppText({ variant = 'body', style, ...props }: Props) {
  const styles = useThemeStyles(createStyles);

  return <Text {...props} style={[styles[variant], style]} />;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  display: { ...typography.display, color: colors.text },
  heading: { ...typography.heading, color: colors.text },
  title: { ...typography.title, color: colors.text },
  label: { ...typography.label, color: colors.text },
  body: { ...typography.body, color: colors.body },
  caption: { ...typography.caption, color: colors.muted },
});
