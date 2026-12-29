import type { NavigatorScreenParams } from '@react-navigation/native';
import type { Category } from '../types/recipe';

export type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
};

export type DiscoverStackParamList = {
  Discover: undefined;
  Category: { category: Category };
  RecipeDetails: { recipeId: string };
};

export type RecipeFormParams =
  | { mode: 'create' }
  | { mode: 'edit'; recipeId: string };

export type MyRecipesStackParamList = {
  MyRecipes: undefined;
  RecipeForm: RecipeFormParams;
  RecipeDetails: { recipeId: string };
};

export type JournalStackParamList = {
  JournalList: undefined;
  JournalDetail: { entryId: string };
  JournalForm: { entryId?: string; recipeId?: string } | undefined;
  RecipeDetails: { recipeId: string };
  QrScanner: undefined;
};

export type ShoppingTabParams = undefined;

export type MainTabParamList = {
  DiscoverTab: NavigatorScreenParams<DiscoverStackParamList> | undefined;
  MyRecipesTab: NavigatorScreenParams<MyRecipesStackParamList> | undefined;
  ShoppingTab: ShoppingTabParams;
  JournalTab: NavigatorScreenParams<JournalStackParamList> | undefined;
};

export type PrivateStackParamList = {
  PrivateHome: undefined;
  MainTabs: NavigatorScreenParams<MainTabParamList> | undefined;
  Profile: undefined;
  QrScanner: undefined;
};
