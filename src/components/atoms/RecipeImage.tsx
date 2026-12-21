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

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    backgroundColor: '#E8ECF2',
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
    color: '#697487',
    fontSize: 28,
  },
});
