import { useEffect, useRef, useState } from 'react';
import { Linking } from 'react-native';
import { useCameraPermission } from 'react-native-vision-camera';

/** VisionCamera rechecks permission on AppState becoming active, including after Settings. */
export function useCameraPermissionRecovery() {
  const permission = useCameraPermission();
  const [requesting, setRequesting] = useState(false);
  const [requestDenied, setRequestDenied] = useState(false);
  const [issue, setIssue] = useState<'request' | 'settings' | null>(null);
  const mounted = useRef(false);
  const busy = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  async function request(): Promise<void> {
    if (!permission.canRequestPermission || busy.current) return;
    busy.current = true;
    setRequesting(true);
    setIssue(null);
    try {
      const granted = await permission.requestPermission();
      if (mounted.current) setRequestDenied(!granted);
    } catch {
      if (mounted.current) setIssue('request');
    } finally {
      busy.current = false;
      if (mounted.current) setRequesting(false);
    }
  }

  async function openSettings(): Promise<void> {
    if (busy.current) return;
    busy.current = true;
    setIssue(null);
    try {
      await Linking.openSettings();
    } catch {
      if (mounted.current) setIssue('settings');
    } finally {
      busy.current = false;
    }
  }

  return { ...permission, requesting, requestDenied, issue, request, openSettings };
}
