import type { ThemeColors } from '../../theme';
import { useThemeStyles } from '../../theme/ThemeContext';
import { radius } from '../../theme';
import { useEffect, useRef, useState } from 'react';
import type { JSX } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { resolveRecipeImageUri } from '../../services/recipeImageService';

export type RecipeImageProps = {
  imagePath: string | null;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  variant?: 'thumbnail' | 'hero';
};

export function RecipeImage({
  imagePath,
  accessibilityLabel = 'Recipe image',
  style,
  variant = 'thumbnail',
}: RecipeImageProps): JSX.Element {
  const styles = useThemeStyles(createStyles);

  const imageUri = resolveRecipeImageUri(imagePath);
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const isMountedRef = useRef<boolean>(false);
  const showFallback = imageUri === null || failedUri === imageUri;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  return (
    <View
      accessibilityLabel={showFallback ? 'No recipe image available' : accessibilityLabel}
      accessible={showFallback}
      style={[styles.container, variant === 'hero' && styles.hero, style]}
    >
      {showFallback ? (
        variant === 'hero' ? (
          <View style={styles.heroPlaceholder}>
            <View style={styles.plate}><Text style={styles.heroIcon}>🍽️</Text></View>
            <Text style={styles.placeholderCaption}>No photo yet</Text>
          </View>
        ) : <Text style={styles.placeholder}>🍽️</Text>
      ) : (
        <Image
          accessibilityLabel={accessibilityLabel}
          resizeMode="cover"
          source={{ uri: imageUri }}
          style={styles.image}
          onError={() => {
            if (isMountedRef.current && imageUri !== null) {
              setFailedUri(imageUri);
            }
          }}
        />
      )}
    </View>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  container: {
    alignItems: 'center',
    backgroundColor: colors.subtle,
    borderRadius: radius.md,
    height: 84,
    justifyContent: 'center',
    overflow: 'hidden',
    width: 84,
  },
  hero: { backgroundColor: colors.accentSurface, borderRadius: radius.xl },
  heroPlaceholder: { alignItems: 'center', gap: 8 },
  plate: {
    width: 112, height: 112, borderRadius: radius.pill, borderWidth: 2,
    borderColor: colors.border, backgroundColor: colors.surfaceRaised,
    alignItems: 'center', justifyContent: 'center',
  },
  heroIcon: { fontSize: 48 },
  placeholderCaption: { color: colors.muted, fontSize: 14 },
  image: {
    height: '100%',
    width: '100%',
  },
  placeholder: {
    color: colors.muted,
    fontSize: 28,
  },
});
