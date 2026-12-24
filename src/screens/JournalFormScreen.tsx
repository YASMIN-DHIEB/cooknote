
import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RecipeImage } from '../components/atoms/RecipeImage';
import { RecipeCameraCapture } from '../components/organisms/RecipeCameraCapture';
import {
  copyRecipeImageToPrivateStorage,
  deleteRecipeImage,
} from '../services/recipeImageService';
import { useJournalStore } from '../store/useJournalStore';
import type { JournalEntry } from '../types/journal';
import type { Recipe } from '../types/recipe';

type Props = {
  recipes: readonly Pick<Recipe, 'id' | 'title'>[];
  /** Present when editing an existing entry. */
  entry?: JournalEntry;
  onSaved: () => void;
  onCancel: () => void;
};

const RATINGS = [1, 2, 3, 4, 5] as const;

const discard = (path: string | null) => {
  deleteRecipeImage(path).catch(() => undefined);
};

export function JournalFormScreen({
  recipes,
  entry,
  onSaved,
  onCancel,
}: Props) {
  const originalPhoto = entry?.photoPath ?? null;
  const [recipeId, setRecipeId] = useState(entry?.recipeId ?? null);
  const [rating, setRating] = useState(entry?.rating ?? 0);
  const [comment, setComment] = useState(entry?.comment ?? '');
  const [photoPath, setPhotoPath] = useState(originalPhoto);
  const [isCameraOpen, setCameraOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const addEntry = useJournalStore(state => state.addEntry);
  const updateEntry = useJournalStore(state => state.updateEntry);

  // A photo that was never saved is deleted when it is replaced or cancelled.
  const changePhoto = (next: string | null) => {
    if (photoPath !== originalPhoto) {
      discard(photoPath);
    }
    setPhotoPath(next);
  };

  const choosePhoto = async () => {
    try {
      const response = await launchImageLibrary({
        mediaType: 'photo',
        selectionLimit: 1,
      });

      const asset = response.assets?.[0];

      if (asset?.uri) {
        changePhoto(
          await copyRecipeImageToPrivateStorage(
            asset.uri,
            asset.fileName,
            asset.type,
          ),
        );
      } else if (response.errorCode) {
        Alert.alert('Photo unavailable', 'Unable to choose this photo.');
      }
    } catch {
      Alert.alert('Photo unavailable', 'The photo could not be saved.');
    }
  };

  const save = () => {
    const title =
      recipes.find(recipe => recipe.id === recipeId)?.title ??
      entry?.recipeTitle;

    if (!recipeId || !title || rating === 0) {
      setError('Choose a recipe and a rating.');
      return;
    }

    const draft = {
      recipeId,
      recipeTitle: title,
      photoPath,
      rating,
      comment: comment.trim(),
      date: entry?.date ?? new Date().toISOString(),
    };

    const saved = entry
      ? updateEntry(entry.id, draft)
      : addEntry(draft);

    if (!saved) {
      setError('The entry could not be saved. Please log in again.');
      return;
    }

    if (originalPhoto !== photoPath) {
      discard(originalPhoto);
    }

    onSaved();
  };

  const cancel = () => {
    if (photoPath !== originalPhoto) {
      discard(photoPath);
    }
    onCancel();
  };

  if (isCameraOpen) {
    return (
      <RecipeCameraCapture
        onCancel={() => setCameraOpen(false)}
        onPhotoCaptured={path => {
          changePhoto(path);
          setCameraOpen(false);
        }}
      />
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>
          {entry ? 'Edit entry' : 'New entry'}
        </Text>

        <Text style={styles.label}>Recipe</Text>

        <View style={styles.row}>
          {recipes.map(recipe => (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ selected: recipe.id === recipeId }}
              key={recipe.id}
              onPress={() => setRecipeId(recipe.id)}
              style={[
                styles.choice,
                recipe.id === recipeId && styles.selected,
              ]}
              testID={`recipe-${recipe.id}`}>
              <Text
                style={
                  recipe.id === recipeId
                    ? styles.selectedText
                    : styles.text
                }>
                {recipe.title}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>Rating</Text>

        <View style={styles.row}>
          {RATINGS.map(value => (
            <Pressable
              accessibilityLabel={`${value} out of 5`}
              accessibilityRole="button"
              key={value}
              onPress={() => setRating(value)}
              testID={`rating-${value}`}>
              <Text style={styles.star}>
                {value <= rating ? '★' : '☆'}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>Comment</Text>

        <TextInput
          accessibilityLabel="Comment"
          multiline
          onChangeText={setComment}
          style={styles.input}
          value={comment}
        />

        {photoPath ? (
          <RecipeImage imagePath={photoPath} style={styles.photo} />
        ) : null}

        <View style={styles.row}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setCameraOpen(true)}
            testID="take-photo">
            <Text style={styles.link}>Take photo</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={choosePhoto}
            testID="choose-photo">
            <Text style={styles.link}>Choose photo</Text>
          </Pressable>

          {photoPath ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => changePhoto(null)}
              testID="remove-photo">
              <Text style={styles.error}>Remove photo</Text>
            </Pressable>
          ) : null}
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <View style={styles.row}>
          <Pressable
            accessibilityRole="button"
            onPress={cancel}
            testID="cancel">
            <Text style={styles.link}>Cancel</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={save}
            testID="save">
            <Text style={styles.link}>Save</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F8FAFD',
  },
  content: {
    padding: 20,
    gap: 12,
  },
  title: {
    color: '#141C30',
    fontSize: 28,
    fontWeight: '700',
  },
  label: {
    color: '#141C30',
    fontSize: 15,
    fontWeight: '600',
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  choice: {
    borderColor: '#D9DFE8',
    borderRadius: 18,
    borderWidth: 1,
    padding: 10,
  },
  selected: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  text: {
    color: '#354052',
  },
  selectedText: {
    color: '#FFFFFF',
  },
  star: {
    color: '#F59E0B',
    fontSize: 32,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderColor: '#D9DFE8',
    borderRadius: 10,
    borderWidth: 1,
    color: '#141C30',
    minHeight: 90,
    padding: 12,
  },
  photo: {
    width: '100%',
    height: 190,
  },
  link: {
    color: '#2563EB',
    fontWeight: '600',
  },
  error: {
    color: '#B42318',
  },
});
