import { useEffect, useRef, useState } from 'react';
import type { JSX } from 'react';
import { FileSystem } from 'react-native-file-access';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
  usePhotoOutput,
} from 'react-native-vision-camera';
import {
  copyRecipeImageToPrivateStorage,
  deleteRecipeImage,
} from '../../services/recipeImageService';

export type RecipeCameraCaptureProps = {
  onPhotoCaptured: (relativeImagePath: string) => void;
  onCancel: () => void;
};

export function RecipeCameraCapture({
  onPhotoCaptured,
  onCancel,
}: RecipeCameraCaptureProps): JSX.Element {
  const { hasPermission, canRequestPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice('back');
  const photoOutput = usePhotoOutput({ containerFormat: 'jpeg' });
  const [isRequestingPermission, setIsRequestingPermission] = useState<boolean>(false);
  const [isCapturing, setIsCapturing] = useState<boolean>(false);
  const [isCameraStarted, setIsCameraStarted] = useState<boolean>(false);
  const [isCameraRuntimeError, setIsCameraRuntimeError] = useState<boolean>(false);
  const [cameraRestartKey, setCameraRestartKey] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const isMountedRef = useRef<boolean>(false);
  const isCapturingRef = useRef<boolean>(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  async function askForCameraPermission(): Promise<void> {
    if (isRequestingPermission || !canRequestPermission) {
      return;
    }
    setIsRequestingPermission(true);
    setErrorMessage(null);
    try {
      const granted = await requestPermission();
      if (isMountedRef.current && !granted) {
        setErrorMessage("L'accès à l'appareil photo a été refusé.");
      }
    } catch {
      if (isMountedRef.current) {
        setErrorMessage("La demande d'autorisation de l'appareil photo a échoué.");
      }
    } finally {
      if (isMountedRef.current) {
        setIsRequestingPermission(false);
      }
    }
  }

  async function capturePhoto(): Promise<void> {
    if (isCapturingRef.current || !isCameraStarted) {
      return;
    }

    isCapturingRef.current = true;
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

    if (!isMountedRef.current) {
      await deleteRecipeImage(relativeImagePath).catch(() => undefined);
      return;
    }

    onPhotoCaptured(relativeImagePath);
    isCapturingRef.current = false;
    setIsCapturing(false);
  }

  function handleCameraError(): void {
    if (isMountedRef.current) {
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
      {hasPermission && device !== undefined ? (
        <Camera
          key={cameraRestartKey}
          device={device}
          isActive
          onError={handleCameraError}
          onStarted={() => setIsCameraStarted(true)}
          onStopped={() => setIsCameraStarted(false)}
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
          <View style={styles.messageCard}>
            <Text accessibilityRole="alert" style={styles.message}>
              {canRequestPermission
                ? 'CookNote a besoin de la caméra pour photographier votre recette.'
                : 'Autorisez l’accès à la caméra dans les réglages de votre appareil pour prendre une photo.'}
            </Text>
            {canRequestPermission ? (
              <Pressable
                accessibilityLabel="Autoriser l’appareil photo"
                accessibilityRole="button"
                disabled={isRequestingPermission}
                onPress={() => void askForCameraPermission()}
                style={styles.primaryButton}
              >
                <Text style={styles.primaryButtonLabel}>
                  {isRequestingPermission ? 'Demande en cours…' : 'Autoriser la caméra'}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : device === undefined ? (
          <View style={styles.messageCard}>
            <Text accessibilityRole="alert" style={styles.message}>
              Aucun appareil photo arrière n’est disponible.
            </Text>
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
    backgroundColor: '#101318',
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
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '700',
  },
  textButton: {
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  textButtonLabel: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
  messageCard: {
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    gap: 14,
    maxWidth: 420,
    padding: 18,
    width: '100%',
  },
  message: {
    color: '#202838',
    fontSize: 15,
    lineHeight: 22,
  },
  capturePanel: {
    alignItems: 'center',
    gap: 12,
  },
  cameraStatus: {
    color: '#FFFFFF',
    fontSize: 14,
  },
  primaryButton: {
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: '#2563EB',
    borderRadius: 22,
    minWidth: 170,
    paddingHorizontal: 20,
    paddingVertical: 13,
  },
  disabledButton: {
    opacity: 0.6,
  },
  primaryButtonLabel: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  errorText: {
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    color: '#B42318',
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
