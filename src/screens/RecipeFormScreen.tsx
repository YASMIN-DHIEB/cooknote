import { useEffect, useRef, useState } from 'react';
import type { JSX } from 'react';
import { launchImageLibrary } from 'react-native-image-picker';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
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
    return () => {
      isMountedRef.current = false;
      if (!saveWasSubmittedRef.current) {
        for (const path of pendingImagePathsRef.current) {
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
    } catch {
      saveWasSubmittedRef.current = false;
      if (isMountedRef.current) {
        Alert.alert('Recipe not saved', 'Your recipe could not be saved. Please try again.');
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
    return message === undefined ? null : <Text style={styles.errorText}>{message}</Text>;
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
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.heading}>{mode === 'edit' ? 'Edit Recipe' : 'Create Recipe'}</Text>

        <Text style={styles.label}>Recipe photo (optional)</Text>
        {imagePath !== null ? (
          <RecipeImage
            accessibilityLabel="Selected recipe photo preview"
            imagePath={imagePath}
            style={styles.imagePreview}
          />
        ) : null}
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

        <Text style={styles.label}>Title</Text>
        <TextInput
          accessibilityLabel="Recipe title"
          onChangeText={setTitle}
          placeholder="For example, Vegetable Couscous"
          style={styles.textInput}
          value={title}
        />
        {renderError('title')}

        <Text style={styles.label}>Description</Text>
        <TextInput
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

        <View style={styles.numberFields}>
          <View style={styles.numberField}>
            <Text style={styles.label}>Preparation time (minutes)</Text>
            <TextInput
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
          accessibilityLabel="Number of servings"
          keyboardType="number-pad"
          onChangeText={setServings}
          style={styles.textInput}
          value={servings}
        />
        {renderError('servings')}

        <Text style={styles.label}>Ingredients</Text>
        {ingredientInputs.map((ingredient, index) => (
          <View key={`ingredient-${index}`} style={styles.editorCard}>
            <TextInput
              accessibilityLabel={`Ingredient ${index + 1} name`}
              onChangeText={(name) => updateIngredient(index, { name })}
              placeholder="Ingredient name"
              style={styles.textInput}
              value={ingredient.name}
            />
            <View style={styles.ingredientFields}>
              <TextInput
                accessibilityLabel={`Ingredient ${index + 1} quantity`}
                keyboardType="decimal-pad"
                onChangeText={(quantity) => updateIngredient(index, { quantity })}
                placeholder="Quantity"
                style={[styles.textInput, styles.quantityInput]}
                value={ingredient.quantity}
              />
              <TextInput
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

        <Text style={styles.label}>Preparation steps</Text>
        {steps.map((step, index) => (
          <View key={`step-${index}`} style={styles.editorCard}>
            <TextInput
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

        <Text style={styles.label}>Tags (optional, separated by commas)</Text>
        <TextInput
          accessibilityLabel="Optional recipe tags"
          onChangeText={setTagsText}
          placeholder="Quick, vegetarian"
          style={styles.textInput}
          value={tagsText}
        />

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
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#F8FAFD',
    flex: 1,
  },
  content: {
    padding: 20,
    paddingBottom: 36,
  },
  heading: {
    color: '#141C30',
    fontSize: 28,
    fontWeight: '700',
    marginBottom: 8,
  },
  imagePreview: {
    borderRadius: 12,
    height: 190,
    marginBottom: 10,
    width: '100%',
  },
  photoActions: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  disabledButton: {
    opacity: 0.6,
  },
  label: {
    color: '#141C30',
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 8,
    marginTop: 18,
  },
  textInput: {
    backgroundColor: '#FFFFFF',
    borderColor: '#D9DFE8',
    borderRadius: 10,
    borderWidth: 1,
    color: '#141C30',
    fontSize: 15,
    minHeight: 46,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  multilineInput: {
    minHeight: 88,
  },
  errorText: {
    color: '#B42318',
    fontSize: 13,
    marginTop: 6,
  },
  choiceList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  choice: {
    backgroundColor: '#FFFFFF',
    borderColor: '#D9DFE8',
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  selectedChoice: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  choiceText: {
    color: '#354052',
    fontSize: 14,
    textTransform: 'capitalize',
  },
  selectedChoiceText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  numberFields: {
    flexDirection: 'row',
    gap: 12,
  },
  numberField: {
    flex: 1,
  },
  editorCard: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E4E8EF',
    borderRadius: 12,
    borderWidth: 1,
    gap: 10,
    marginBottom: 10,
    padding: 12,
  },
  ingredientFields: {
    flexDirection: 'row',
    gap: 8,
  },
  quantityInput: {
    flex: 1,
  },
  unitInput: {
    flex: 2,
  },
  removeButton: {
    alignSelf: 'flex-start',
    paddingVertical: 6,
  },
  removeButtonText: {
    color: '#B42318',
    fontSize: 14,
    fontWeight: '500',
  },
  secondaryButton: {
    alignSelf: 'flex-start',
    borderColor: '#2563EB',
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 2,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  secondaryButtonText: {
    color: '#2563EB',
    fontSize: 14,
    fontWeight: '600',
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 28,
  },
  actionButton: {
    alignItems: 'center',
    borderRadius: 10,
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  cancelButton: {
    backgroundColor: '#E8ECF2',
  },
  cancelButtonText: {
    color: '#354052',
    fontSize: 15,
    fontWeight: '600',
  },
  saveButton: {
    backgroundColor: '#2563EB',
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
});
