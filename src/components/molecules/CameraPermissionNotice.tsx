import { Pressable, StyleSheet, Text, View } from 'react-native';
import { cameraColors } from '../../theme';
import type { useCameraPermissionRecovery } from '../../hooks/useCameraPermissionRecovery';

type Props = {
  permission: ReturnType<typeof useCameraPermissionRecovery>;
  language: 'fr' | 'en';
};

export function CameraPermissionNotice({ permission, language }: Props) {
  const french = language === 'fr';
  const restricted = permission.status === 'restricted';
  const denied = restricted || permission.requestDenied || !permission.canRequestPermission;
  const message = restricted
    ? (french ? 'L’accès à la caméra est restreint par les réglages de l’appareil.' : 'Camera access is restricted by device settings.')
    : denied
      ? (french ? 'L’accès à la caméra a été refusé. Autorisez-le dans les réglages de CookNote.' : 'Camera permission was denied. You can enable it in CookNote settings.')
      : (french ? 'CookNote a besoin de la caméra pour utiliser cette fonctionnalité.' : 'Camera permission is required.');
  const issue = permission.issue === 'request'
    ? (french ? 'La demande d’autorisation a échoué. Réessayez.' : 'Camera permission could not be requested.')
    : permission.issue === 'settings'
      ? (french ? 'Impossible d’ouvrir les réglages. Ouvrez-les manuellement.' : 'Could not open settings. Please open them manually.')
      : null;

  return (
    <View style={styles.card}>
      <Text accessibilityRole="alert" style={styles.text}>{message}</Text>
      {permission.canRequestPermission && !restricted && (
        <Pressable accessibilityRole="button" accessibilityLabel={french ? 'Autoriser l’appareil photo' : 'Allow camera'}
          disabled={permission.requesting} onPress={() => void permission.request()} style={styles.button}>
          <Text style={styles.buttonText}>{french ? 'Autoriser la caméra' : 'Allow camera'}</Text>
        </Pressable>
      )}
      {denied && (
        <Pressable accessibilityRole="button" accessibilityLabel={french ? 'Ouvrir les réglages' : 'Open settings'}
          onPress={() => void permission.openSettings()} style={styles.button}>
          <Text style={styles.buttonText}>{french ? 'Ouvrir les réglages' : 'Open settings'}</Text>
        </Pressable>
      )}
      {issue && <Text accessibilityRole="alert" style={styles.text}>{issue}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { alignSelf: 'center', backgroundColor: cameraColors.white, borderRadius: 14, gap: 12, maxWidth: 420, padding: 18, width: '100%' },
  text: { color: cameraColors.controlText, fontSize: 15, lineHeight: 22 },
  button: { minHeight: 48, justifyContent: 'center', alignItems: 'center', backgroundColor: cameraColors.action, borderRadius: 22, paddingHorizontal: 16 },
  buttonText: { color: cameraColors.white, fontSize: 15, fontWeight: '700' },
});
