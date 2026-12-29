import { createNativeStackNavigator, type NativeStackScreenProps } from '@react-navigation/native-stack';
import { PrivateHomeScreen } from '../screens/PrivateHomeScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { MainTabsNavigator } from './MainTabsNavigator';
import type { PrivateStackParamList } from './types';

const Stack = createNativeStackNavigator<PrivateStackParamList>();

function MainTabsRoute({ navigation }: NativeStackScreenProps<PrivateStackParamList, 'MainTabs'>) {
  return <MainTabsNavigator onOpenProfile={() => navigation.push('Profile')} />;
}

export function PrivateNavigator() {
  return (
    <Stack.Navigator initialRouteName="MainTabs" screenOptions={{ headerShown: false }}>
      <Stack.Screen name="MainTabs" component={MainTabsRoute} />
      <Stack.Screen name="Profile" component={ProfileScreen} options={{ headerShown: true, title: 'Profile' }} />
      <Stack.Screen name="PrivateHome" component={PrivateHomeScreen} />
    </Stack.Navigator>
  );
}
