import { createNativeStackNavigator, type NativeStackScreenProps } from '@react-navigation/native-stack';
import { PrivateHomeScreen } from '../screens/PrivateHomeScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { MainTabsNavigator } from './MainTabsNavigator';
import type { PrivateStackParamList } from './types';

const Stack = createNativeStackNavigator<PrivateStackParamList>();

function MainTabsRoute({
  navigation,
  isGuest,
  onExitGuest,
}: NativeStackScreenProps<PrivateStackParamList, 'MainTabs'> & {
  isGuest: boolean;
  onExitGuest?: () => void;
}) {
  return (
    <MainTabsNavigator
      isGuest={isGuest}
      onExitGuest={onExitGuest}
      onOpenProfile={isGuest ? undefined : () => navigation.push('Profile')}
    />
  );
}

export function PrivateNavigator({
  isGuest = false,
  onExitGuest,
}: {
  isGuest?: boolean;
  onExitGuest?: () => void;
}) {
  return (
    <Stack.Navigator initialRouteName="MainTabs" screenOptions={{ headerShown: false }}>
      <Stack.Screen name="MainTabs">
        {props => <MainTabsRoute {...props} isGuest={isGuest} onExitGuest={onExitGuest} />}
      </Stack.Screen>
      {!isGuest && (
        <>
          <Stack.Screen name="Profile" component={ProfileScreen} options={{ headerShown: true, title: 'Profile' }} />
          <Stack.Screen name="PrivateHome" component={PrivateHomeScreen} />
        </>
      )}
    </Stack.Navigator>
  );
}
