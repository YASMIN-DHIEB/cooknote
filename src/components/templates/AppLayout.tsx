import type { ThemeColors } from '../../theme';
import { useThemeStyles } from '../../theme/ThemeContext';
import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView, Platform, ScrollView, StyleSheet,
  type ScrollViewProps, type StyleProp, type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { spacing } from '../../theme';

type Props = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  edges?: Edge[];
  padded?: boolean;
  /** Optional in-content header. Native navigation headers remain owned by navigation. */
  header?: ReactNode;
  /** Enable for form content. Leave disabled for FlatList and SectionList screens. */
  scroll?: boolean;
  keyboardAware?: boolean;
  keyboardVerticalOffset?: number;
  contentContainerStyle?: ScrollViewProps['contentContainerStyle'];
};

/** Shared safe-area surface with opt-in header and keyboard-aware scrolling. */
export function AppLayout({
  children, style, edges, padded = false, header, scroll = false,
  keyboardAware = false, keyboardVerticalOffset = 0, contentContainerStyle,
}: Props) {
  const styles = useThemeStyles(createStyles);
  const content = scroll ? (
    <ScrollView contentContainerStyle={contentContainerStyle}
      keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  ) : children;

  return (
    <SafeAreaView {...(edges ? { edges } : {})} style={[styles.screen, padded && styles.padded, style]}>
      {header}
      {keyboardAware ? (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={keyboardVerticalOffset}>
          {content}
        </KeyboardAvoidingView>
      ) : content}
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  padded: { padding: spacing.xl },
});
