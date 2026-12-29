import { radius, shadows, spacing, touchTarget, typography, type ThemeColors } from '../theme';
import { useTheme, useThemeStyles } from '../theme/ThemeContext';
import { useEffect, useRef, useState } from 'react';
import type { JSX } from 'react';
import { launchImageLibrary } from 'react-native-image-picker';
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AppLayout } from '../components/templates/AppLayout';
import {
  RECIPE_CATEGORIES,
  RECIPE_DIFFICULTIES,
  type Category,
  type Difficulty,
  type Ingredient,
  type RecipeDraft,
} from '../types/recipe';
import {
  copyRecipeImageToPrivateStorage,
  deleteRecipeImage,
} from '../services/recipeImageService';
import { RecipeImage } from '../components/atoms/RecipeImage';
import { RecipeCameraCapture } from '../components/organisms/RecipeCameraCapture';
import { PersistedActionError, persistenceErrorMessage } from '../store/runPersistedAction';

export type RecipeFormScreenProps = {
  mode: 'create' | 'edit';
  initialRecipe?: RecipeDraft;
  onSave: (draft: RecipeDraft) => void | Promise<void>;
  onCancel: () => void;
};

type IngredientInput = {
  name: string;
  quantity: string;
  unit: string;
};

type FormErrors = Record<string, string>;

function createIngredientInput(ingredient?: Ingredient): IngredientInput {
  return {
    name: ingredient?.name ?? '',
    quantity: ingredient === undefined ? '' : String(ingredient.quantity),
    unit: ingredient?.unit ?? '',
  };
}

export function RecipeFormScreen({
  mode,
  initialRecipe,
  onSave,
  onCancel,
}: RecipeFormScreenProps): JSX.Element {
  const { colors } = useTheme();
  const styles = useThemeStyles(createStyles);

  const [title, setTitle] = useState<string>(initialRecipe?.title ?? '');
  const [description, setDescription] = useState<string>(initialRecipe?.description ?? '');
  const [category, setCategory] = useState<Category | ''>(initialRecipe?.category ?? '');
  const [difficulty, setDifficulty] = useState<Difficulty | ''>(initialRecipe?.difficulty ?? '');
  const [prepTime, setPrepTime] = useState<string>(
    initialRecipe === undefined ? '' : String(initialRecipe.prepTimeMinutes),
  );
  const [cookTime, setCookTime] = useState<string>(
    initialRecipe === undefined ? '' : String(initialRecipe.cookTimeMinutes),
  );
  const [servings, setServings] = useState<string>(
    initialRecipe === undefined ? '1' : String(initialRecipe.servings),
  );
  const [ingredientInputs, setIngredientInputs] = useState<IngredientInput[]>(
    initialRecipe === undefined || initialRecipe.ingredients.length === 0
      ? [createIngredientInput()]
      : initialRecipe.ingredients.map((ingredient) => createIngredientInput(ingredient)),
  );
  const [steps, setSteps] = useState<string[]>(
    initialRecipe === undefined || initialRecipe.instructions.length === 0
      ? ['']
      : [...initialRecipe.instructions],
  );
  const [tagsText, setTagsText] = useState<string>(initialRecipe?.tags.join(', ') ?? '');
  const [imagePath, setImagePath] = useState<string | null>(initialRecipe?.image ?? null);
  const [newImagePath, setNewImagePath] = useState<string | null>(null);
  const [isCameraOpen, setIsCameraOpen] = useState<boolean>(false);
  const [isPickingImage, setIsPickingImage] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const isMountedRef = useRef<boolean>(false);
  const isBusyRef = useRef<boolean>(false);
  const pendingImagePathsRef = useRef<Set<string>>(new Set());
  const saveWasSubmittedRef = useRef<boolean>(false);

  useEffect(() => {
    isMountedRef.current = true;
    const pendingImagePaths = pendingImagePathsRef.current;
    return () => {
      isMountedRef.current = false;
      if (!saveWasSubmittedRef.current) {
        for (const path of pendingImagePaths) {
          void deleteRecipeImage(path).catch(() => undefined);
        }
      }
    };
  }, []);

  async function choosePhoto(): Promise<void> {
    if (isBusyRef.current) {
      return;
    }

    isBusyRef.current = true;
    setIsPickingImage(true);
    try {
      const response = await launchImageLibrary({ mediaType: 'photo', selectionLimit: 1 });
      if (response.didCancel === true) {
        return;
      }
      if (response.errorCode !== undefined) {
        Alert.alert('Photo unavailable', response.errorMessage ?? 'Unable to choose this photo.');
        return;
      }

      const asset = response.assets?.[0];
      if (asset?.uri === undefined) {
        Alert.alert('Photo unavailable', 'The selected photo did not include a local image file.');
        return;
      }

      const copiedPath = await copyRecipeImageToPrivateStorage(
        asset.uri,
        asset.fileName,
        asset.type,
      );
      if (!isMountedRef.current) {
        await deleteRecipeImage(copiedPath);
        return;
      }
      await acceptCopiedImage(copiedPath);
    } catch {
      if (isMountedRef.current) {
        Alert.alert('Photo unavailable', 'The photo could not be saved on this device. Please try again.');
      }
    } finally {
      isBusyRef.current = false;
      if (isMountedRef.current) {
        setIsPickingImage(false);
      }
    }
  }

  async function acceptCopiedImage(copiedPath: string): Promise<void> {
    if (!isMountedRef.current) {
      await deleteRecipeImage(copiedPath);
      return;
    }
    const previousPendingPaths = [...pendingImagePathsRef.current];
    pendingImagePathsRef.current.add(copiedPath);
    setNewImagePath(copiedPath);
    setImagePath(copiedPath);
    for (const previousPendingPath of previousPendingPaths) {
      try {
        await deleteRecipeImage(previousPendingPath);
        pendingImagePathsRef.current.delete(previousPendingPath);
      } catch {
        // Keep failed cleanup tracked for cancellation or unmount cleanup.
      }
    }
  }

  async function removePhoto(): Promise<void> {
    if (isBusyRef.current) {
      return;
    }
    isBusyRef.current = true;
    setIsPickingImage(true);
    try {
      if (newImagePath !== null) {
        await deleteRecipeImage(newImagePath);
        pendingImagePathsRef.current.delete(newImagePath);
        if (isMountedRef.current) {
          setNewImagePath(null);
        }
      }
      if (isMountedRef.current) {
        setImagePath(null);
      }
    } catch {
      if (isMountedRef.current) {
        Alert.alert(
          'Photo not removed',
          'The local photo could not be deleted, so it remains attached to this recipe.',
        );
      }
    } finally {
      isBusyRef.current = false;
      if (isMountedRef.current) {
        setIsPickingImage(false);
      }
    }
  }

  async function cancelForm(): Promise<void> {
    if (isBusyRef.current) {
      return;
    }
    isBusyRef.current = true;
    for (const path of pendingImagePathsRef.current) {
      try {
        await deleteRecipeImage(path);
        pendingImagePathsRef.current.delete(path);
      } catch {
        // Keep cancellation available if private-file cleanup fails.
      }
    }
    onCancel();
    isBusyRef.current = false;
  }

  async function validateAndSave(): Promise<void> {
    if (isBusyRef.current) {
      return;
    }
    const nextErrors: FormErrors = {};
    const prepTimeMinutes = Number(prepTime);
    const cookTimeMinutes = Number(cookTime);
    const servingCount = Number(servings);

    if (title.trim().length === 0) {
      nextErrors.title = 'Enter a recipe title.';
    }
    if (description.trim().length === 0) {
      nextErrors.description = 'Enter a short description.';
    }
    if (category === '') {
      nextErrors.category = 'Choose a category.';
    }
    if (difficulty === '') {
      nextErrors.difficulty = 'Choose a difficulty.';
    }
    if (
      prepTime.trim().length === 0 ||
      !Number.isFinite(prepTimeMinutes) ||
      prepTimeMinutes < 0
    ) {
      nextErrors.prepTime = 'Enter a valid preparation time of 0 minutes or more.';
    }
    if (
      cookTime.trim().length === 0 ||
      !Number.isFinite(cookTimeMinutes) ||
      cookTimeMinutes < 0
    ) {
      nextErrors.cookTime = 'Enter a valid cooking time of 0 minutes or more.';
    }
    if (!Number.isInteger(servingCount) || servingCount < 1) {
      nextErrors.servings = 'Enter at least 1 serving.';
    }
    if (ingredientInputs.length === 0) {
      nextErrors.ingredients = 'Add at least one ingredient.';
    }

    const ingredients = ingredientInputs.map((ingredient, index) => {
      const quantity = Number(ingredient.quantity);
      if (
        ingredient.name.trim().length === 0 ||
        ingredient.unit.trim().length === 0 ||
        !Number.isFinite(quantity) ||
        quantity <= 0
      ) {
        nextErrors[`ingredient-${index}`] =
          'Enter an ingredient name, a quantity greater than 0, and a unit.';
      }
      return {
        name: ingredient.name.trim(),
        quantity,
        unit: ingredient.unit.trim(),
      };
    });

    const instructions = steps.map((step, index) => {
      const trimmedStep = step.trim();
      if (trimmedStep.length === 0) {
        nextErrors[`step-${index}`] = 'Enter a preparation step.';
      }
      return trimmedStep;
    });
    if (steps.length === 0) {
      nextErrors.instructions = 'Add at least one preparation step.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || category === '' || difficulty === '') {
      return;
    }

    const draft: RecipeDraft = {
      title: title.trim(),
      description: description.trim(),
      category,
      difficulty,
      prepTimeMinutes,
      cookTimeMinutes,
      servings: servingCount,
      ingredients,
      instructions,
      tags: tagsText
        .split(',')
        .map((tag) => tag.trim())
        .filter((tag) => tag.length > 0),
      image: imagePath,
    };
    isBusyRef.current = true;
    setIsSaving(true);
    try {
      let pendingCleanupFailed = false;
      for (const pendingPath of pendingImagePathsRef.current) {
        if (pendingPath === imagePath) {
          continue;
        }
        try {
          await deleteRecipeImage(pendingPath);
          pendingImagePathsRef.current.delete(pendingPath);
        } catch {
          pendingCleanupFailed = true;
        }
      }

      if (pendingCleanupFailed) {
        if (isMountedRef.current) {
          Alert.alert(
            'Photo cleanup incomplete',
            'An unused local photo could not be deleted. Try saving again after cleanup succeeds.',
          );
        }
        return;
      }

      saveWasSubmittedRef.current = true;
      await onSave(draft);
      pendingImagePathsRef.current.clear();
      if (isMountedRef.current) {
        setNewImagePath(null);
      }
    } catch (error) {
      saveWasSubmittedRef.current = false;
      if (error instanceof PersistedActionError && error.rollbackUnconfirmed && imagePath) {
        // The write may have reached disk even though rollback failed.
        // Keep the file rather than risk breaking a persisted recipe.
        pendingImagePathsRef.current.delete(imagePath);
        if (isMountedRef.current) setNewImagePath(null);
      }
      if (isMountedRef.current) {
        Alert.alert(error instanceof PersistedActionError && error.rollbackUnconfirmed
          ? 'Recipe save not confirmed' : 'Recipe not saved', error instanceof PersistedActionError
          ? persistenceErrorMessage(error)
          : 'Your recipe could not be saved. Please try again.');
      }
    } finally {
      isBusyRef.current = false;
      if (isMountedRef.current) {
        setIsSaving(false);
      }
    }
  }

  function updateIngredient(index: number, update: Partial<IngredientInput>): void {
    setIngredientInputs((current) =>
      current.map((ingredient, ingredientIndex) =>
        ingredientIndex === index ? { ...ingredient, ...update } : ingredient,
      ),
    );
  }

  function renderError(field: string): JSX.Element | null {
    const message = errors[field];
    return message === undefined ? null : <Text accessibilityRole="alert" style={styles.errorText}>{message}</Text>;
  }

  if (isCameraOpen) {
    return (
      <RecipeCameraCapture
        onCancel={() => setIsCameraOpen(false)}
        onPhotoCaptured={(relativeImagePath) => {
          void acceptCopiedImage(relativeImagePath);
          setIsCameraOpen(false);
        }}
      />
    );
  }

  return (
    <AppLayout edges={['left', 'right']} style={styles.container} scroll keyboardAware contentContainerStyle={styles.content}>
        <Text accessibilityRole="header" style={styles.heading}>{mode === 'edit' ? 'Edit Recipe' : 'Create Recipe'}</Text>
        <Text style={styles.subtitle}>{mode === 'edit' ? 'Update your recipe details.' : 'Save a recipe to your personal collection.'}</Text>

        <View style={styles.section}>
        <Text style={styles.sectionTitle}>Recipe photo (optional)</Text>
        {imagePath !== null ? (
          <RecipeImage
            accessibilityLabel="Selected recipe photo preview"
            imagePath={imagePath}
            style={styles.imagePreview}
          />
        ) : (
          <View style={styles.photoPlaceholder}>
            <Text accessible={false} importantForAccessibility="no" style={styles.photoIcon}>🍽️</Text>
            <Text style={styles.photoHint}>Add a photo from your camera or gallery.</Text>
          </View>
        )}
        <View style={styles.photoActions}>
          <Pressable
            accessibilityRole="button"
            disabled={isBusyRef.current || isPickingImage || isSaving}
            onPress={() => setIsCameraOpen(true)}
            style={styles.secondaryButton}
          >
            <Text style={styles.secondaryButtonText}>Take photo</Text>
          </Pressable>
          <Pressable
            accessibilityLabel="Choose recipe photo from gallery"
            accessibilityRole="button"
            disabled={isBusyRef.current || isPickingImage || isSaving}
            onPress={() => void choosePhoto()}
            style={[styles.secondaryButton, isPickingImage && styles.disabledButton]}
          >
            <Text style={styles.secondaryButtonText}>
              {isPickingImage ? 'Choosing photo…' : 'Choose photo'}
            </Text>
          </Pressable>
          {imagePath !== null ? (
            <Pressable
              accessibilityLabel="Remove recipe photo"
              accessibilityRole="button"
              disabled={isBusyRef.current || isPickingImage || isSaving}
              onPress={() => void removePhoto()}
              style={styles.removeButton}
            >
              <Text style={styles.removeButtonText}>Remove photo</Text>
            </Pressable>
          ) : null}
        </View>
        </View>

        <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>Recipe details</Text>
        <Text style={styles.label}>Title</Text>
        <TextInput
              placeholderTextColor={colors.muted}
          accessibilityLabel="Recipe title"
          onChangeText={setTitle}
          placeholder="For example, Vegetable Couscous"
          style={styles.textInput}
          value={title}
        />
        {renderError('title')}

        <Text style={styles.label}>Description</Text>
        <TextInput
              placeholderTextColor={colors.muted}
          accessibilityLabel="Recipe description"
          multiline
          onChangeText={setDescription}
          placeholder="Describe the recipe"
          style={[styles.textInput, styles.multilineInput]}
          textAlignVertical="top"
          value={description}
        />
        {renderError('description')}

        <Text style={styles.label}>Category</Text>
        <View style={styles.choiceList}>
          {RECIPE_CATEGORIES.map((option) => (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ selected: category === option }}
              key={option}
              onPress={() => setCategory(option)}
              style={[styles.choice, category === option && styles.selectedChoice]}
            >
              <Text style={[styles.choiceText, category === option && styles.selectedChoiceText]}>
                {option}
              </Text>
            </Pressable>
          ))}
        </View>
        {renderError('category')}

        <Text style={styles.label}>Difficulty</Text>
        <View style={styles.choiceList}>
          {RECIPE_DIFFICULTIES.map((option) => (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ selected: difficulty === option }}
              key={option}
              onPress={() => setDifficulty(option)}
              style={[styles.choice, difficulty === option && styles.selectedChoice]}
            >
              <Text
                style={[styles.choiceText, difficulty === option && styles.selectedChoiceText]}
              >
                {option}
              </Text>
            </Pressable>
          ))}
        </View>
        {renderError('difficulty')}
        </View>

        <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>Timing and servings</Text>
        <View style={styles.numberFields}>
          <View style={styles.numberField}>
            <Text style={styles.label}>Preparation time (minutes)</Text>
            <TextInput
              placeholderTextColor={colors.muted}
              accessibilityLabel="Preparation time in minutes"
              keyboardType="number-pad"
              onChangeText={setPrepTime}
              style={styles.textInput}
              value={prepTime}
            />
            {renderError('prepTime')}
          </View>
          <View style={styles.numberField}>
            <Text style={styles.label}>Cooking time (minutes)</Text>
            <TextInput
              placeholderTextColor={colors.muted}
              accessibilityLabel="Cooking time in minutes"
              keyboardType="number-pad"
              onChangeText={setCookTime}
              style={styles.textInput}
              value={cookTime}
            />
            {renderError('cookTime')}
          </View>
        </View>

        <Text style={styles.label}>Servings</Text>
        <TextInput
              placeholderTextColor={colors.muted}
          accessibilityLabel="Number of servings"
          keyboardType="number-pad"
          onChangeText={setServings}
          style={styles.textInput}
          value={servings}
        />
        {renderError('servings')}
        </View>

        <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>Ingredients</Text>
        {ingredientInputs.map((ingredient, index) => (
          <View key={`ingredient-${index}`} style={styles.editorCard}>
            <TextInput
              placeholderTextColor={colors.muted}
              accessibilityLabel={`Ingredient ${index + 1} name`}
              onChangeText={(name) => updateIngredient(index, { name })}
              placeholder="Ingredient name"
              style={styles.textInput}
              value={ingredient.name}
            />
            <View style={styles.ingredientFields}>
              <TextInput
              placeholderTextColor={colors.muted}
                accessibilityLabel={`Ingredient ${index + 1} quantity`}
                keyboardType="decimal-pad"
                onChangeText={(quantity) => updateIngredient(index, { quantity })}
                placeholder="Quantity"
                style={[styles.textInput, styles.quantityInput]}
                value={ingredient.quantity}
              />
              <TextInput
              placeholderTextColor={colors.muted}
                accessibilityLabel={`Ingredient ${index + 1} unit`}
                onChangeText={(unit) => updateIngredient(index, { unit })}
                placeholder="Unit (g, cup…)"
                style={[styles.textInput, styles.unitInput]}
                value={ingredient.unit}
              />
            </View>
            {renderError(`ingredient-${index}`)}
            <Pressable
              accessibilityLabel={`Remove ingredient ${index + 1}`}
              accessibilityRole="button"
              onPress={() =>
                setIngredientInputs((current) =>
                  current.filter((_item, itemIndex) => itemIndex !== index),
                )
              }
              style={styles.removeButton}
            >
              <Text style={styles.removeButtonText}>Remove ingredient</Text>
            </Pressable>
          </View>
        ))}
        {renderError('ingredients')}
        <Pressable
          accessibilityRole="button"
          onPress={() => setIngredientInputs((current) => [...current, createIngredientInput()])}
          style={styles.secondaryButton}
        >
          <Text style={styles.secondaryButtonText}>Add ingredient</Text>
        </Pressable>
        </View>

        <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>Preparation steps</Text>
        {steps.map((step, index) => (
          <View key={`step-${index}`} style={styles.editorCard}>
            <TextInput
              placeholderTextColor={colors.muted}
              accessibilityLabel={`Preparation step ${index + 1}`}
              multiline
              onChangeText={(value) =>
                setSteps((current) =>
                  current.map((currentStep, stepIndex) =>
                    stepIndex === index ? value : currentStep,
                  ),
                )
              }
              placeholder={`Step ${index + 1}`}
              style={[styles.textInput, styles.multilineInput]}
              textAlignVertical="top"
              value={step}
            />
            {renderError(`step-${index}`)}
            <Pressable
              accessibilityLabel={`Remove preparation step ${index + 1}`}
              accessibilityRole="button"
              onPress={() =>
                setSteps((current) => current.filter((_item, itemIndex) => itemIndex !== index))
              }
              style={styles.removeButton}
            >
              <Text style={styles.removeButtonText}>Remove step</Text>
            </Pressable>
          </View>
        ))}
        {renderError('instructions')}
        <Pressable
          accessibilityRole="button"
          onPress={() => setSteps((current) => [...current, ''])}
          style={styles.secondaryButton}
        >
          <Text style={styles.secondaryButtonText}>Add step</Text>
        </Pressable>
        </View>

        <View style={styles.section}>
        <Text style={styles.label}>Tags (optional, separated by commas)</Text>
        <TextInput
              placeholderTextColor={colors.muted}
          accessibilityLabel="Optional recipe tags"
          onChangeText={setTagsText}
          placeholder="Quick, vegetarian"
          style={styles.textInput}
          value={tagsText}
        />
        </View>

        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            disabled={isPickingImage || isSaving}
            onPress={() => void cancelForm()}
            style={[styles.actionButton, styles.cancelButton]}
          >
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </Pressable>
          <Pressable
            accessibilityLabel="Save recipe"
            accessibilityRole="button"
            disabled={isPickingImage || isSaving}
            onPress={() => void validateAndSave()}
            style={[styles.actionButton, styles.saveButton]}
          >
            <Text style={styles.saveButtonText}>
              {isSaving ? 'Saving…' : mode === 'edit' ? 'Save changes' : 'Create recipe'}
            </Text>
          </Pressable>
        </View>
    </AppLayout>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  container: {
    backgroundColor: colors.background,
    flex: 1,
  },
  content: {
    padding: spacing.xl,
    paddingBottom: spacing.xxxl,
  },
  heading: {
    ...typography.display, color: colors.text,
  },
  subtitle: { ...typography.body, color: colors.muted, marginTop: spacing.xs, marginBottom: spacing.lg },
  section: {
    ...shadows.card, backgroundColor: colors.surface, borderColor: colors.border,
    borderWidth: 1, borderRadius: radius.xl, padding: spacing.lg, marginBottom: spacing.lg,
  },
  sectionTitle: { ...typography.title, color: colors.text, marginBottom: spacing.sm },
  imagePreview: {
    borderRadius: radius.lg,
    height: 190,
    marginBottom: spacing.md,
    width: '100%',
  },
  photoPlaceholder: {
    alignItems: 'center', justifyContent: 'center', gap: spacing.sm,
    backgroundColor: colors.accentSurface, borderColor: colors.border, borderWidth: 1,
    borderRadius: radius.lg, minHeight: 132, padding: spacing.lg, marginBottom: spacing.md,
  },
  photoIcon: { fontSize: 36 },
  photoHint: { ...typography.caption, color: colors.body, textAlign: 'center' },
  photoActions: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  disabledButton: {
    opacity: 0.6,
  },
  label: {
    ...typography.label, color: colors.body,
    marginBottom: spacing.sm, marginTop: spacing.md,
  },
  textInput: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    color: colors.text,
    fontSize: 16,
    minHeight: touchTarget,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  multilineInput: {
    minHeight: 88,
  },
  errorText: {
    color: colors.danger,
    ...typography.caption, marginTop: spacing.sm,
  },
  choiceList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  choice: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.pill,
    borderWidth: 1,
    minHeight: touchTarget, justifyContent: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  selectedChoice: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  choiceText: {
    color: colors.body,
    fontSize: 14,
    textTransform: 'capitalize',
  },
  selectedChoiceText: {
    color: colors.onPrimary,
    fontWeight: '600',
  },
  numberFields: {
    flexDirection: 'row',
    flexWrap: 'wrap', gap: spacing.md,
  },
  numberField: {
    flex: 1, minWidth: 128,
  },
  editorCard: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: spacing.sm,
    marginBottom: spacing.md,
    padding: spacing.md,
  },
  ingredientFields: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  quantityInput: {
    flex: 1,
  },
  unitInput: {
    flex: 2,
  },
  removeButton: {
    alignSelf: 'flex-start',
    minHeight: touchTarget, justifyContent: 'center', paddingHorizontal: spacing.sm,
  },
  removeButtonText: {
    color: colors.danger,
    fontSize: 14,
    fontWeight: '500',
  },
  secondaryButton: {
    alignSelf: 'flex-start',
    borderColor: colors.primary,
    borderRadius: radius.pill,
    borderWidth: 1,
    minHeight: touchTarget, justifyContent: 'center', marginTop: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  secondaryButtonText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '600',
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.md,
  },
  actionButton: {
    alignItems: 'center',
    borderRadius: radius.pill,
    flex: 1,
    minHeight: touchTarget, justifyContent: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  cancelButton: {
    backgroundColor: colors.subtle,
  },
  cancelButtonText: {
    color: colors.body,
    fontSize: 15,
    fontWeight: '600',
  },
  saveButton: {
    backgroundColor: colors.primary,
  },
  saveButtonText: {
    color: colors.onPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
});
