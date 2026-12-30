import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { LoginScreen } from '../screens/LoginScreen';
import { RegisterScreen } from '../screens/RegisterScreen';
import type { AuthStackParamList } from './types';

const Stack = createNativeStackNavigator<AuthStackParamList>();

export function AuthNavigator({ onContinueAsGuest }: { onContinueAsGuest: () => void }) {
  return (
    <Stack.Navigator initialRouteName="Login" screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Login">
        {props => (
          <LoginScreen
            onRegister={() => props.navigation.navigate('Register')}
            onContinueAsGuest={onContinueAsGuest}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="Register">
        {props => <RegisterScreen onLogin={() => props.navigation.popTo('Login')} />}
      </Stack.Screen>
    </Stack.Navigator>
  );
}
