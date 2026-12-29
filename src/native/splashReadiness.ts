import { NativeModules, Platform } from 'react-native';

type SplashModule = { markReady: () => void };
let signalled = false;

/** Release the native splash once per JS session, after the gate is renderable. */
export function notifyNativeSplashReady(): void {
  if (signalled || (Platform.OS !== 'android' && Platform.OS !== 'ios')) return;
  const splash = NativeModules.CookNoteSplash as SplashModule | undefined;
  if (!splash) return;
  try {
    splash.markReady();
    signalled = true;
  } catch (error) {
    console.warn('Could not release the CookNote splash screen.', error);
  }
}
