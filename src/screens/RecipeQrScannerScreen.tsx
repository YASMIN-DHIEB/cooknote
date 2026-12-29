import { cameraColors } from '../theme';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { AppState, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Camera, useCameraDevice } from 'react-native-vision-camera';
import { useCameraPermissionRecovery } from '../hooks/useCameraPermissionRecovery';
import { CameraPermissionNotice } from '../components/molecules/CameraPermissionNotice';
import { parseRecipeQr } from '../utils/recipeQr';
import { useRecipeQrScannerOutput, type ScannerOutputOptions } from './RecipeQrScannerOutput';

type Props = {
  onCancel: () => void;
  /** Return false when the ID is not visible to the current account. */
  onRecipe: (id: string) => boolean;
};

type ActiveScannerProps = ScannerOutputOptions & {
  device: NonNullable<ReturnType<typeof useCameraDevice>>;
};

// Mount the output only while the screen owns the camera. Metro selects the
// Android ML Kit output or the iOS native Object Output for this hook.
function ActiveScanner({ device, onValue, onError }: ActiveScannerProps) {
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const output = useRecipeQrScannerOutput({
    onValue: value => { if (mounted.current) onValue(value); },
    onError: () => { if (mounted.current) onError(); },
  });
  return (
    <Camera device={device} isActive outputs={[output]} style={StyleSheet.absoluteFill}
      onError={() => { if (mounted.current) onError(); }} />
  );
}

export function RecipeQrScannerScreen({ onCancel, onRecipe }: Props) {
  const focused = useIsFocused();
  const [appActive, setAppActive] = useState(() => AppState.currentState == null || AppState.currentState === 'active');
  const permission = useCameraPermissionRecovery();
  const { hasPermission } = permission;
  const device = useCameraDevice('back');
  const [message, setMessage] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);
  const [, recheckDevice] = useState(0);
  const mounted = useRef(false);
  const handled = useRef(false);

  useEffect(() => {
    mounted.current = true;
    const subscription = AppState.addEventListener('change', state => setAppActive(state === 'active'));
    return () => { mounted.current = false; subscription.remove(); };
  }, []);

  const handleValue = useCallback((value: string | undefined) => {
    if (!mounted.current || handled.current || !focused || !appActive) return;
    handled.current = true;
    setPaused(true);
    const id = parseRecipeQr(value);
    if (!id) {
      setMessage('This is not a CookNote recipe QR code.');
      return;
    }
    try {
      if (!onRecipe(id)) setMessage('Recipe not found in your catalogue.');
    } catch {
      setMessage('The recipe could not be opened. Please try again.');
    }
  }, [appActive, focused, onRecipe]);

  const handleError = useCallback(() => {
    if (!mounted.current || handled.current) return;
    handled.current = true;
    setPaused(true);
    setMessage('The camera could not start or scan. Please try again.');
  }, []);

  if (Platform.OS !== 'ios' && Platform.OS !== 'android') {
    return <View style={styles.message}><Text accessibilityRole="alert">QR scanning is unavailable on this platform.</Text>
      <Pressable accessibilityRole="button" onPress={onCancel}><Text>Close</Text></Pressable></View>;
  }

  return (
    <View style={styles.container}>
      {focused && appActive && hasPermission && device !== undefined && !paused && (
        <ActiveScanner device={device} onValue={handleValue} onError={handleError} />
      )}
      <View style={styles.overlay}>
        <Text style={styles.title}>Scan a recipe QR code</Text>
        {!hasPermission && <CameraPermissionNotice permission={permission} language="en" />}
        {hasPermission && device === undefined && (
          <>
            <Text accessibilityRole="alert" style={styles.text}>
              No rear camera is available. Close other camera apps or restart CookNote if the problem continues.
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Retry camera availability"
              onPress={() => recheckDevice(value => value + 1)}>
              <Text style={styles.text}>Try again</Text>
            </Pressable>
          </>
        )}
        {message && <Text accessibilityRole="alert" style={styles.text}>{message}</Text>}
        {message && hasPermission && device !== undefined && (
          <Pressable accessibilityRole="button" onPress={() => { handled.current = false; setMessage(null); setPaused(false); }}><Text style={styles.text}>Try again</Text></Pressable>
        )}
        <Pressable accessibilityRole="button" onPress={() => { handled.current = true; setPaused(true); onCancel(); }}><Text style={styles.text}>Close</Text></Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: cameraColors.backdrop },
  message: { flex: 1, justifyContent: 'center', padding: 24, gap: 16 },
  overlay: { marginTop: 'auto', backgroundColor: cameraColors.panel, padding: 20, gap: 14 },
  title: { color: cameraColors.white, fontSize: 22, fontWeight: '700' },
  text: { color: cameraColors.white, fontSize: 16, paddingVertical: 8 },
});
