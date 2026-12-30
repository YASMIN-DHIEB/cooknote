import { createBottomTabNavigator, type BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator, type NativeStackScreenProps } from '@react-navigation/native-stack';
import { createContext, useContext } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { CategoryScreen } from '../screens/CategoryScreen';
import { DiscoverScreen } from '../screens/DiscoverScreen';
import { JournalDetailScreen } from '../screens/JournalDetailScreen';
import { JournalFormScreen } from '../screens/JournalFormScreen';
import { JournalListScreen } from '../screens/JournalListScreen';
import { MyRecipesScreen } from '../screens/MyRecipesScreen';
import { RecipeDetailsScreen } from '../screens/RecipeDetailsScreen';
import { RecipeFormScreen } from '../screens/RecipeFormScreen';
import { ShoppingListScreen } from '../screens/ShoppingListScreen';
import { AppText } from '../components/atoms/AppText';
import { FeedbackState } from '../components/molecules/FeedbackState';
import { useRecipeCatalogue, useRecipeFavorites } from '../hooks/useRecipeCatalogue';
import { RecipeQrScannerScreen } from '../screens/RecipeQrScannerScreen';
import { useAuthStore } from '../store/useAuthStore';
import { persistenceErrorMessage, PersistedActionError } from '../store/runPersistedAction';
import { useJournalEntries } from '../store/useJournalStore';
import {
  useRecipesStore,
  useUserRecipes,
} from '../store/useRecipesStore';
import { selectFavoriteRecipeIds, useFavoriteRecipes, useFavoritesStore } from '../store/useFavoritesStore';
import type { RecipeDraft } from '../types/recipe';
import { useTheme } from '../theme/ThemeContext';
import { TabIcon } from './TabIcon';
import type {
  DiscoverStackParamList,
  JournalStackParamList,
  MainTabParamList,
  MyRecipesStackParamList,
} from './types';

const Tabs = createBottomTabNavigator<MainTabParamList>();
const DiscoverStack = createNativeStackNavigator<DiscoverStackParamList>();
const RecipesStack = createNativeStackNavigator<MyRecipesStackParamList>();
const JournalStack = createNativeStackNavigator<JournalStackParamList>();

// Stable render functions keep the tab icons mounted across navigator renders.
const makeTabIcon = (tab: keyof MainTabParamList) =>
  ({ focused, color }: { focused: boolean; color: string }) => <TabIcon tab={tab} focused={focused} color={color} />;
const tabBarIcons = {
  DiscoverTab: makeTabIcon('DiscoverTab'),
  MyRecipesTab: makeTabIcon('MyRecipesTab'),
  ShoppingTab: makeTabIcon('ShoppingTab'),
  JournalTab: makeTabIcon('JournalTab'),
} satisfies Record<keyof MainTabParamList, ReturnType<typeof makeTabIcon>>;

const OpenProfileContext = createContext<(() => void) | undefined>(undefined);
const ExitGuestContext = createContext<(() => void) | undefined>(undefined);

function LogoutButton() {
  const { colors } = useTheme();
  const logout = useAuthStore(state => state.logout);
  return (
    <Pressable accessibilityRole="button" onPress={logout} hitSlop={10}>
      <Text style={{ color: colors.primary, fontWeight: '600' }}>Log out</Text>
    </Pressable>
  );
}

function HeaderActions() {
  const openProfile = useContext(OpenProfileContext);
  const exitGuest = useContext(ExitGuestContext);
  const { colors } = useTheme();
  return (
    <View style={headerStyles.actions}>
      {exitGuest && (
        <Pressable accessibilityRole="button" accessibilityLabel="Exit guest" onPress={exitGuest} hitSlop={10}>
          <Text style={{ color: colors.primary, fontWeight: '600' }}>Exit guest</Text>
        </Pressable>
      )}
      {openProfile && (
        <Pressable accessibilityRole="button" accessibilityLabel="Open Profile" onPress={openProfile} hitSlop={10}>
          <Text style={{ color: colors.primary, fontWeight: '600' }}>Profile</Text>
        </Pressable>
      )}
      {!exitGuest && <LogoutButton />}
    </View>
  );
}

const headerStyles = StyleSheet.create({
  actions: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  tabLabel: { fontSize: 12, fontWeight: '600', marginBottom: 3 },
});
const stackOptions = { headerRight: () => <HeaderActions /> };

function CataloguePending({ status, retry }: {
  status: 'loading' | 'error'; retry: () => void;
}) {
  return status === 'loading'
    ? <FeedbackState loading message="Loading recipes…" />
    : <FeedbackState message="We couldn’t load recipes. Please try again." actionLabel="Try again" onAction={retry} />;
}

function DiscoverRoute({ navigation }: NativeStackScreenProps<DiscoverStackParamList, 'Discover'>) {
  return (
    <DiscoverScreen
      onSelectCategory={category => navigation.navigate('Category', { category })}
      onSelectRecipe={recipeId => navigation.navigate('RecipeDetails', { recipeId })}
    />
  );
}

function CategoryRoute({ navigation, route }: NativeStackScreenProps<DiscoverStackParamList, 'Category'>) {
  return (
    <CategoryScreen
      category={route.params.category}
      onSelectRecipe={recipeId => navigation.navigate('RecipeDetails', { recipeId })}
    />
  );
}

function AuthenticatedDiscoverDetailsRoute({
  route,
}: {
  route: NativeStackScreenProps<DiscoverStackParamList, 'RecipeDetails'>['route'];
}) {
  const { recipes, status, retry } = useRecipeCatalogue();
  const { ids, toggle } = useRecipeFavorites();
  const recipe = recipes.find(item => item.id === route.params.recipeId);
  if (status !== 'success') return <CataloguePending status={status} retry={retry} />;
  if (!recipe) return <AppText style={{ padding: 20 }}>This recipe could not be found.</AppText>;
  return (
    <RecipeDetailsScreen
      recipeId={route.params.recipeId}
      recipe={recipe}
      isFavorite={ids.includes(route.params.recipeId)}
      onToggleFavorite={() => toggle(route.params.recipeId)}
    />
  );
}

function GuestDiscoverDetailsRoute({
  route,
}: {
  route: NativeStackScreenProps<DiscoverStackParamList, 'RecipeDetails'>['route'];
}) {
  const { recipes, status, retry } = useRecipeCatalogue();
  const recipe = recipes.find(item => item.id === route.params.recipeId);
  if (status !== 'success') return <CataloguePending status={status} retry={retry} />;
  if (!recipe) return <AppText style={{ padding: 20 }}>This recipe could not be found.</AppText>;
  return (
    <RecipeDetailsScreen
      recipeId={route.params.recipeId}
      recipe={recipe}
      showShoppingAction={false}
    />
  );
}

function DiscoverDetailsRoute({
  route,
  isGuest,
}: NativeStackScreenProps<DiscoverStackParamList, 'RecipeDetails'> & { isGuest: boolean }) {
  return isGuest
    ? <GuestDiscoverDetailsRoute route={route} />
    : <AuthenticatedDiscoverDetailsRoute route={route} />;
}

function DiscoverNavigator({ isGuest }: { isGuest: boolean }) {
  return (
    <DiscoverStack.Navigator screenOptions={stackOptions}>
      <DiscoverStack.Screen name="Discover" component={DiscoverRoute} />
      <DiscoverStack.Screen name="Category" component={CategoryRoute} />
      <DiscoverStack.Screen name="RecipeDetails">
        {props => <DiscoverDetailsRoute {...props} isGuest={isGuest} />}
      </DiscoverStack.Screen>
    </DiscoverStack.Navigator>
  );
}

function MyRecipesRoute({ navigation }: NativeStackScreenProps<MyRecipesStackParamList, 'MyRecipes'>) {
  const { status, retry } = useRecipeCatalogue();
  const favoriteRecipes = useFavoriteRecipes();
  const createdRecipes = useUserRecipes();
  const { ids } = useRecipeFavorites();
  const unresolvedFavorites = ids.some(id => !favoriteRecipes.some(recipe => recipe.id === id));
  return (
    <MyRecipesScreen
      favoriteRecipes={favoriteRecipes}
      createdRecipes={createdRecipes}
      {...(unresolvedFavorites && status !== 'success' ? { catalogueNotice: { status, retry } } : {})}
      onCreate={() => navigation.navigate('RecipeForm', { mode: 'create' })}
      onSelectRecipe={recipeId => navigation.navigate('RecipeDetails', { recipeId })}
    />
  );
}

function RecipeFormRoute({ navigation, route }: NativeStackScreenProps<MyRecipesStackParamList, 'RecipeForm'>) {
  const recipes = useUserRecipes();
  const params = route.params;
  const initialRecipe = params.mode === 'edit'
    ? recipes.find(recipe => recipe.id === params.recipeId)
    : undefined;
  if (params.mode === 'edit' && initialRecipe === undefined) {
    return (
      <View style={{ padding: 20, gap: 12 }}>
        <AppText>This recipe was not found in your collection.</AppText>
        <Pressable accessibilityRole="button" onPress={() => navigation.goBack()}>
          <AppText>Go back</AppText>
        </Pressable>
      </View>
    );
  }
  function saveRecipe(draft: RecipeDraft): void {
    const store = useRecipesStore.getState();
    if (params.mode === 'edit') {
      store.updateRecipe(params.recipeId, draft);
    } else {
      store.createRecipe(draft);
    }
    navigation.popTo('MyRecipes');
  }
  return (
    <RecipeFormScreen
      key={params.mode === 'edit' ? params.recipeId : 'create'}
      mode={params.mode}
      {...(initialRecipe ? { initialRecipe } : {})}
      onSave={saveRecipe}
      onCancel={() => navigation.goBack()}
    />
  );
}

function MyRecipeDetailsRoute({ navigation, route }: NativeStackScreenProps<MyRecipesStackParamList, 'RecipeDetails'>) {
  const userId = useAuthStore(state => state.currentUserId);
  const recipes = useUserRecipes();
  const favorites = useFavoritesStore(selectFavoriteRecipeIds(userId));
  const ownedRecipe = recipes.find(recipe => recipe.id === route.params.recipeId);
  const { recipes: visible, status, retry } = useRecipeCatalogue();
  const recipe = visible.find(item => item.id === route.params.recipeId);
  if (!recipe && status !== 'success') return <CataloguePending status={status} retry={retry} />;
  if (!recipe) {
    return <AppText style={{ padding: 20 }}>This recipe could not be found.</AppText>;
  }
  function confirmDelete(): void {
    Alert.alert('Delete recipe?', 'This will remove the recipe from your collection.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: () => {
          try {
            if (!useRecipesStore.getState().deleteRecipe(route.params.recipeId)) {
              Alert.alert('Recipe not deleted', 'This recipe is no longer in your collection.');
              return;
            }
            navigation.popTo('MyRecipes');
          } catch (error) {
            Alert.alert('Recipe not deleted', error instanceof PersistedActionError
              ? persistenceErrorMessage(error) : 'Please try again.');
          }
        },
      },
    ]);
  }
  return (
    <RecipeDetailsScreen
      recipeId={recipe.id}
      recipe={recipe}
      isFavorite={favorites.includes(recipe.id)}
      onToggleFavorite={() => {
        try {
          useFavoritesStore.getState().toggleFavorite(recipe.id);
        } catch (error) {
          Alert.alert('Favorite not updated', error instanceof PersistedActionError
            ? persistenceErrorMessage(error) : 'Please try again.');
        }
      }}
      {...(ownedRecipe ? {
        onEdit: () => navigation.navigate('RecipeForm', { mode: 'edit', recipeId: ownedRecipe.id }),
        onDelete: confirmDelete,
      } : {})}
    />
  );
}

function MyRecipesNavigator() {
  return (
    <RecipesStack.Navigator screenOptions={stackOptions}>
      <RecipesStack.Screen name="MyRecipes" component={MyRecipesRoute} />
      <RecipesStack.Screen name="RecipeForm" component={RecipeFormRoute} />
      <RecipesStack.Screen name="RecipeDetails" component={MyRecipeDetailsRoute} />
    </RecipesStack.Navigator>
  );
}

function JournalListRoute({ navigation }: NativeStackScreenProps<JournalStackParamList, 'JournalList'>) {
  return (
    <JournalListScreen
      onAdd={() => navigation.navigate('JournalForm')}
      onSelect={entryId => navigation.navigate('JournalDetail', { entryId })}
      onScan={() => navigation.navigate('QrScanner')}
    />
  );
}

function JournalDetailRoute({ navigation, route }: NativeStackScreenProps<JournalStackParamList, 'JournalDetail'>) {
  const entry = useJournalEntries().find(item => item.id === route.params.entryId);
  const { recipes, status, retry } = useRecipeCatalogue();
  const recipe = recipes.find(item => item.id === entry?.recipeId);
  return (
    <JournalDetailScreen
      entryId={route.params.entryId}
      onEdit={entry => navigation.navigate('JournalForm', { entryId: entry.id })}
      onDeleted={() => navigation.popTo('JournalList')}
      {...(recipe ? { onViewRecipe: () => navigation.navigate('RecipeDetails', { recipeId: recipe.id }) } : {})}
      {...(!recipe && status !== 'success' ? { associationStatus: status, onRetryRecipes: retry } : {})}
    />
  );
}

function JournalFormRoute({ navigation, route }: NativeStackScreenProps<JournalStackParamList, 'JournalForm'>) {
  const entries = useJournalEntries();
  const entryId = route.params?.entryId;
  const entry = entries.find(item => item.id === entryId);
  const { recipes, status, retry } = useRecipeCatalogue();
  const initialRecipeId = route.params?.recipeId;

  if (entryId !== undefined && !entry) {
    return <AppText>Entry not found.</AppText>;
  }
  if (status === 'error') {
    return (
      <View style={{ padding: 20, gap: 12 }}>
        <AppText>Could not load recipes.</AppText>
        <Pressable accessibilityRole="button" onPress={retry}>
          <AppText>Try again</AppText>
        </Pressable>
      </View>
    );
  }
  if (status === 'loading') {
    return <ActivityIndicator accessibilityLabel="Loading recipes" />;
  }
  return (
    <JournalFormScreen
      key={entryId ?? initialRecipeId ?? 'new'}
      recipes={recipes}
      {...(initialRecipeId && recipes.some(recipe => recipe.id === initialRecipeId) ? { initialRecipeId } : {})}
      {...(entry ? { entry } : {})}
      onSaved={() => navigation.popTo('JournalList')}
      onCancel={() => navigation.goBack()}
      onBrowseRecipes={() => navigation.getParent<BottomTabNavigationProp<MainTabParamList>>()?.navigate('DiscoverTab', { screen: 'Discover' })}
    />
  );
}

function JournalRecipeDetailsRoute({ route }: NativeStackScreenProps<JournalStackParamList, 'RecipeDetails'>) {
  const { recipes, status, retry } = useRecipeCatalogue();
  const recipe = recipes.find(item => item.id === route.params.recipeId);
  if (!recipe && status !== 'success') return <CataloguePending status={status} retry={retry} />;
  if (!recipe) return <AppText style={{ padding: 20 }}>This recipe could not be found.</AppText>;
  return <RecipeDetailsScreen recipeId={recipe.id} recipe={recipe} />;
}

function JournalQrRoute({ navigation }: NativeStackScreenProps<JournalStackParamList, 'QrScanner'>) {
  const { recipes, status, retry } = useRecipeCatalogue();
  if (status !== 'success') return <CataloguePending status={status} retry={retry} />;
  return (
    <RecipeQrScannerScreen
      onCancel={() => navigation.goBack()}
      onRecipe={id => {
        if (!recipes.some(recipe => recipe.id === id)) return false;
        navigation.replace('JournalForm', { recipeId: id });
        return true;
      }}
    />
  );
}

function JournalNavigator() {
  return (
    <JournalStack.Navigator screenOptions={stackOptions}>
      <JournalStack.Screen name="JournalList" component={JournalListRoute} />
      <JournalStack.Screen name="JournalDetail" component={JournalDetailRoute} />
      <JournalStack.Screen name="JournalForm" component={JournalFormRoute} />
      <JournalStack.Screen name="RecipeDetails" component={JournalRecipeDetailsRoute} />
      <JournalStack.Screen name="QrScanner" component={JournalQrRoute} options={{ presentation: 'modal', title: 'Scan recipe QR' }} />
    </JournalStack.Navigator>
  );
}

export function MainTabsNavigator({
  onOpenProfile,
  isGuest = false,
  onExitGuest,
}: {
  onOpenProfile?: () => void;
  isGuest?: boolean;
  onExitGuest?: () => void;
}) {
  // Prefetch once while keeping non-recipe tabs available.
  useRecipeCatalogue();
  const { colors } = useTheme();
  return (
    <OpenProfileContext.Provider value={onOpenProfile}>
    <ExitGuestContext.Provider value={isGuest ? onExitGuest : undefined}>
    <Tabs.Navigator screenOptions={({ route }) => ({
      headerShown: false,
      tabBarActiveTintColor: colors.primary,
      tabBarInactiveTintColor: colors.muted,
      tabBarIconSize: 24,
      tabBarIcon: tabBarIcons[route.name],
      tabBarLabelStyle: headerStyles.tabLabel,
      tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
    })}>
      <Tabs.Screen name="DiscoverTab" options={{ title: 'Discover', tabBarAccessibilityLabel: 'Discover' }}>
        {() => <DiscoverNavigator isGuest={isGuest} />}
      </Tabs.Screen>
      {!isGuest && (
        <>
          <Tabs.Screen name="MyRecipesTab" component={MyRecipesNavigator} options={{ title: 'My Recipes', tabBarAccessibilityLabel: 'My Recipes' }} />
          <Tabs.Screen
            name="ShoppingTab"
            component={ShoppingListScreen}
            options={{ title: 'Shopping', tabBarAccessibilityLabel: 'Shopping', headerShown: true, ...stackOptions }}
          />
          <Tabs.Screen name="JournalTab" component={JournalNavigator} options={{ title: 'Journal', tabBarAccessibilityLabel: 'Journal' }} />
        </>
      )}
    </Tabs.Navigator>
    </ExitGuestContext.Provider>
    </OpenProfileContext.Provider>
  );
}
