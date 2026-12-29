import type { ThemeColors } from '../../theme';
import { useThemeStyles } from '../../theme/ThemeContext';
import { useEffect, useRef, useState } from 'react';
import type { JSX } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { resolveRecipeImageUri } from '../../services/recipeImageService';

export type RecipeImageProps = {
  imagePath: string | null;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

export function RecipeImage({
  imagePath,
  accessibilityLabel = 'Recipe image',
  style,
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
      style={[styles.container, style]}
    >
      {showFallback ? (
        <Text style={styles.placeholder}>🍽️</Text>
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
    borderRadius: 12,
    height: 84,
    justifyContent: 'center',
    overflow: 'hidden',
    width: 84,
  },
  image: {
    height: '100%',
    width: '100%',
  },
  placeholder: {
    color: colors.muted,
    fontSize: 28,
  },
});
