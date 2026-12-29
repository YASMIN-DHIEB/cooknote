import { cameraColors } from '../../theme';
import { useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { JSX } from 'react';
import { NavigationContext } from '@react-navigation/native';
import { FileSystem } from 'react-native-file-access';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  Camera,
  useCameraDevice,
  usePhotoOutput,
} from 'react-native-vision-camera';
import {
  copyRecipeImageToPrivateStorage,
  deleteRecipeImage,
} from '../../services/recipeImageService';
import { useCameraPermissionRecovery } from '../../hooks/useCameraPermissionRecovery';
import { CameraPermissionNotice } from '../molecules/CameraPermissionNotice';

export type RecipeCameraCaptureProps = {
  onPhotoCaptured: (relativeImagePath: string) => void;
  onCancel: () => void;
};

export function RecipeCameraCapture({
  onPhotoCaptured,
  onCancel,
}: RecipeCameraCaptureProps): JSX.Element {
  const permission = useCameraPermissionRecovery();
  const { hasPermission } = permission;
  const navigation = useContext(NavigationContext);
  const subscribeFocus = useCallback((notify: () => void) => {
    if (!navigation) return () => {};
    const focus = navigation.addListener('focus', notify);
    const blur = navigation.addListener('blur', notify);
    return () => { focus(); blur(); };
  }, [navigation]);
  const getFocus = useCallback(() => navigation?.isFocused() ?? true, [navigation]);
  const focused = useSyncExternalStore(subscribeFocus, getFocus);
  const [appActive, setAppActive] = useState(() => AppState.currentState == null || AppState.currentState === 'active');
  const [, recheckDevice] = useState(0);
  const active = focused && appActive;
  const activeRef = useRef(active);
  const activityVersion = useRef(0);
  if (activeRef.current !== active) activityVersion.current += 1;
  activeRef.current = active;
  const device = useCameraDevice('back');
  const photoOutput = usePhotoOutput({ containerFormat: 'jpeg' });
  const [isCapturing, setIsCapturing] = useState<boolean>(false);
  const [isCameraStarted, setIsCameraStarted] = useState<boolean>(false);
  const [isCameraRuntimeError, setIsCameraRuntimeError] = useState<boolean>(false);
  const [cameraRestartKey, setCameraRestartKey] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const isMountedRef = useRef<boolean>(true);
  const isCapturingRef = useRef<boolean>(false);

  useEffect(() => {
    isMountedRef.current = true;
    const subscription = AppState.addEventListener('change', state => setAppActive(state === 'active'));
    return () => {
      isMountedRef.current = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (!active || device === undefined) setIsCameraStarted(false);
  }, [active, device]);

  async function capturePhoto(): Promise<void> {
    if (isCapturingRef.current || !isCameraStarted || !activeRef.current) {
      return;
    }

    isCapturingRef.current = true;
    const captureVersion = activityVersion.current;
    setIsCapturing(true);
    setIsCameraRuntimeError(false);
    setErrorMessage(null);
    let temporaryFilePath: string;
    let relativeImagePath: string;

    try {
      const photoFile = await photoOutput.capturePhotoToFile({}, {});
      temporaryFilePath = photoFile.filePath;
      const fileName = temporaryFilePath.split(/[\\/]/).pop();
      relativeImagePath = await copyRecipeImageToPrivateStorage(
        `file://${temporaryFilePath}`,
        fileName,
        'image/jpeg',
      );
    } catch {
      if (isMountedRef.current) {
        setErrorMessage('La photo n’a pas pu être prise ou enregistrée. Réessayez.');
      }
      isCapturingRef.current = false;
      if (isMountedRef.current) {
        setIsCapturing(false);
      }
      return;
    }

    // Only remove the temporary source after the private copy has succeeded.
    try {
      await FileSystem.unlink(temporaryFilePath);
    } catch {
      // The saved private copy remains valid if temporary cleanup fails.
    }

    if (!isMountedRef.current || !activeRef.current || captureVersion !== activityVersion.current) {
      await deleteRecipeImage(relativeImagePath).catch(() => undefined);
      isCapturingRef.current = false;
      if (isMountedRef.current) setIsCapturing(false);
      return;
    }

    onPhotoCaptured(relativeImagePath);
    isCapturingRef.current = false;
    setIsCapturing(false);
  }

  function handleCameraError(): void {
    if (isMountedRef.current && activeRef.current) {
      setIsCameraStarted(false);
      setIsCameraRuntimeError(true);
      setErrorMessage('La caméra a rencontré une erreur. Vous pouvez réessayer.');
    }
  }

  function retryCamera(): void {
    if (!isCameraRuntimeError || isCapturingRef.current) {
      return;
    }
    setIsCameraStarted(false);
    setIsCameraRuntimeError(false);
    setErrorMessage(null);
    setCameraRestartKey((currentKey) => currentKey + 1);
  }

  return (
    <View style={styles.container}>
      {active && hasPermission && device !== undefined ? (
        <Camera
          key={cameraRestartKey}
          device={device}
          isActive
          onError={handleCameraError}
          onStarted={() => { if (isMountedRef.current && activeRef.current) setIsCameraStarted(true); }}
          onStopped={() => { if (isMountedRef.current) setIsCameraStarted(false); }}
          outputs={[photoOutput]}
          style={StyleSheet.absoluteFill}
        />
      ) : null}

      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.heading}>Photo de recette</Text>
          <Pressable
            accessibilityLabel="Annuler la photo"
            accessibilityRole="button"
            onPress={onCancel}
            style={styles.textButton}
          >
            <Text style={styles.textButtonLabel}>Annuler</Text>
          </Pressable>
        </View>

        {!hasPermission ? (
          <CameraPermissionNotice permission={permission} language="fr" />
        ) : device === undefined ? (
          <View style={styles.messageCard}>
            <Text accessibilityRole="alert" style={styles.message}>
              Aucun appareil photo arrière n’est disponible. Fermez les autres applications utilisant la caméra ou redémarrez CookNote si le problème persiste.
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Réessayer la disponibilité de la caméra"
              onPress={() => recheckDevice(value => value + 1)} style={styles.primaryButton}>
              <Text style={styles.primaryButtonLabel}>Réessayer</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.capturePanel}>
            {!isCameraStarted ? (
              <Text style={styles.cameraStatus}>Démarrage de la caméra…</Text>
            ) : null}
            <Pressable
              accessibilityLabel="Prendre une photo de recette"
              accessibilityRole="button"
              disabled={!isCameraStarted || isCapturing}
              onPress={() => void capturePhoto()}
              style={[styles.primaryButton, (!isCameraStarted || isCapturing) && styles.disabledButton]}
            >
              <Text style={styles.primaryButtonLabel}>
                {isCapturing ? 'Enregistrement…' : 'Prendre la photo'}
              </Text>
            </Pressable>
          </View>
        )}

        {errorMessage !== null ? (
          <View style={styles.errorContainer}>
            <Text accessibilityRole="alert" style={styles.errorText}>
              {errorMessage}
            </Text>
            {isCameraRuntimeError ? (
              <Pressable
                accessibilityLabel="Réessayer de démarrer la caméra"
                accessibilityRole="button"
                onPress={retryCamera}
                style={styles.primaryButton}
              >
                <Text style={styles.primaryButtonLabel}>Réessayer</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: cameraColors.backdrop,
    flex: 1,
  },
  content: {
    flex: 1,
    justifyContent: 'space-between',
    padding: 20,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  heading: {
    color: cameraColors.white,
    fontSize: 22,
    fontWeight: '700',
  },
  textButton: {
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  textButtonLabel: {
    color: cameraColors.white,
    fontSize: 15,
    fontWeight: '600',
  },
  messageCard: {
    alignSelf: 'center',
    backgroundColor: cameraColors.white,
    borderRadius: 14,
    gap: 14,
    maxWidth: 420,
    padding: 18,
    width: '100%',
  },
  message: {
    color: cameraColors.controlText,
    fontSize: 15,
    lineHeight: 22,
  },
  capturePanel: {
    alignItems: 'center',
    gap: 12,
  },
  cameraStatus: {
    color: cameraColors.white,
    fontSize: 14,
  },
  primaryButton: {
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: cameraColors.action,
    borderRadius: 22,
    minWidth: 170,
    paddingHorizontal: 20,
    paddingVertical: 13,
  },
  disabledButton: {
    opacity: 0.6,
  },
  primaryButtonLabel: {
    color: cameraColors.white,
    fontSize: 15,
    fontWeight: '700',
  },
  errorText: {
    alignSelf: 'center',
    backgroundColor: cameraColors.white,
    borderRadius: 10,
    color: cameraColors.danger,
    fontSize: 14,
    maxWidth: 420,
    padding: 12,
    width: '100%',
  },
  errorContainer: {
    alignSelf: 'center',
    gap: 10,
    maxWidth: 420,
    width: '100%',
  },
});
