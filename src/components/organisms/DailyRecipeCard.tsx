import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { RecipeImage } from '../atoms/RecipeImage';
import { recipeRepository } from '../../repositories/recipeRepository';
import type { Recipe } from '../../types/recipe';
import { radius, shadows, spacing, typography, type ThemeColors } from '../../theme';
import { useThemeStyles } from '../../theme/ThemeContext';

type Props = {
  recipes: readonly Recipe[];
  day: Date;
  userId: string | null;
  onSelect?: (id: string) => void;
};

// Share choices and initial requests across remounts for this app session.
const sessionChoices = new Map<string, string>();
const initialRequests = new Map<string, Promise<Recipe>>();

function dayKey(day: Date): string {
  return `${day.getFullYear()}-${day.getMonth()}-${day.getDate()}`;
}

function requestInitialRecipe(key: string, recipes: readonly Recipe[]): Promise<Recipe> {
  const pending = initialRequests.get(key);
  if (pending) return pending;
  const request = recipeRepository.getRandom(recipes).finally(() => {
    initialRequests.delete(key);
  });
  initialRequests.set(key, request);
  return request;
}

/** Remount the request state when the account or calendar day changes. */
export function DailyRecipeCard(props: Props) {
  return <DailyRecipeContent key={JSON.stringify([props.userId, dayKey(props.day)])} {...props} />;
}

function DailyRecipeContent({ recipes, day, userId, onSelect }: Props) {
  const styles = useThemeStyles(createStyles);
  const [busy, setBusy] = useState(false);
  const [rerollError, setRerollError] = useState(false);
  const [initialError, setInitialError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const mounted = useRef(false);
  const pending = useRef(false);
  const visible = useRef(recipes);
  visible.current = recipes;
  const key = JSON.stringify([userId, dayKey(day)]);
  const [selectedId, setSelectedId] = useState<string | undefined>(() => sessionChoices.get(key));
  const current = recipes.find(recipe => recipe.id === selectedId);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    let active = true;
    const cached = sessionChoices.get(key);
    if (cached && recipes.some(recipe => recipe.id === cached)) {
      setSelectedId(cached);
      setInitialError(false);
      return () => { active = false; };
    }
    setSelectedId(undefined);
    setInitialError(false);
    if (recipes.length > 0) {
      void requestInitialRecipe(key, recipes).then(result => {
        if (!active) return;
        if (!visible.current.some(recipe => recipe.id === result.id)) {
          setInitialError(true);
          return;
        }
        sessionChoices.set(key, result.id);
        setSelectedId(result.id);
      }, () => {
        if (active) setInitialError(true);
      });
    }
    return () => { active = false; };
  }, [key, recipes, attempt]);

  async function reroll(): Promise<void> {
    if (pending.current || !current) return;
    const alternatives = recipes.filter(recipe => recipe.id !== current.id);
    const candidates = alternatives.length ? alternatives : [current];
    pending.current = true;
    setBusy(true);
    setRerollError(false);
    try {
      const result = await recipeRepository.getRandom(candidates);
      if (!mounted.current) return;
      // The catalogue may have changed while the request was pending.
      if (!visible.current.some(recipe => recipe.id === result.id) ||
          (alternatives.length > 0 && result.id === current.id)) {
        setRerollError(true);
        return;
      }
      sessionChoices.set(key, result.id);
      setSelectedId(result.id);
    } catch {
      if (mounted.current) setRerollError(true);
    } finally {
      pending.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  if (recipes.length === 0) return null;
  if (!current) {
    return (
      <View style={styles.card}>
        <Text style={styles.label}>Daily recipe</Text>
        {initialError ? (
          <>
            <Text accessibilityRole="alert" style={styles.error}>Couldn’t load the daily recipe.</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Retry daily recipe"
              onPress={() => setAttempt(value => value + 1)} style={styles.action}>
              <Text style={styles.label}>Try again</Text>
            </Pressable>
          </>
        ) : <ActivityIndicator accessibilityLabel="Loading daily recipe" />}
      </View>
    );
  }
  return (
    <View style={styles.card}>
      <Text style={styles.label}>Daily recipe</Text>
      <Pressable accessibilityRole="button" disabled={!onSelect} onPress={() => onSelect?.(current.id)} style={styles.content}>
        <RecipeImage imagePath={current.image} accessibilityLabel={`${current.title} photo`} style={styles.image} />
        <Text style={styles.title}>{current.title}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Reroll daily recipe"
        accessibilityState={{ disabled: busy, busy }} disabled={busy} onPress={() => void reroll()} style={styles.action}>
        {busy ? <ActivityIndicator accessibilityLabel="Loading another recipe" /> : <Text style={styles.label}>Another recipe</Text>}
      </Pressable>
      {rerollError && <Text accessibilityRole="alert" style={styles.error}>Couldn’t load another recipe. Try again.</Text>}
    </View>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  card: {
    ...shadows.card, backgroundColor: colors.accentSurface, borderColor: colors.border,
    borderWidth: 1, borderRadius: radius.lg, marginBottom: spacing.md, padding: spacing.lg,
  },
  label: { color: colors.primary, fontWeight: '700' },
  content: { alignItems: 'center', flexDirection: 'row', gap: spacing.lg, marginTop: spacing.sm },
  image: { width: 108, height: 108, borderRadius: radius.lg },
  title: { ...typography.title, color: colors.text, flex: 1 },
  action: {
    alignSelf: 'flex-start', justifyContent: 'center', minHeight: 48,
    paddingHorizontal: spacing.lg, marginTop: spacing.sm, borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  error: { color: colors.danger },
});
