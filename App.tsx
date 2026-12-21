import { useCallback } from 'react';
import type { JSX } from 'react';
import { Alert, StatusBar, useColorScheme } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { RecipeFormScreen } from './src/screens/RecipeFormScreen';
import type { RecipeDraft } from './src/types/recipe';

function App(): JSX.Element {
  const isDarkMode = useColorScheme() === 'dark';
  const handleSave = useCallback((draft: RecipeDraft): void => {
    console.info('Recipe draft received for development testing:', draft);
    Alert.alert('Draft received', 'The draft was received. It has not been persisted.');
  }, []);
  const handleCancel = useCallback((): void => {
    Alert.alert('Form cancelled', 'The temporary development form is still open.');
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
      <RecipeFormScreen mode="create" onCancel={handleCancel} onSave={handleSave} />
    </SafeAreaProvider>
  );
}

export default App;
