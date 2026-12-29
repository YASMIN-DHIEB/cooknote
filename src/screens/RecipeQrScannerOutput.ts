import { isScannedCode, useObjectOutput, type CameraOutput } from 'react-native-vision-camera';

export type ScannerOutputOptions = {
  onValue: (value: string | undefined) => void;
  onError: () => void;
};

const QR_TYPES: ('qr')[] = ['qr'];

// The native Object Output is available on iOS.
export function useRecipeQrScannerOutput({ onValue }: ScannerOutputOptions): CameraOutput {
  return useObjectOutput({
    types: QR_TYPES,
    onObjectsScanned(objects) {
      const code = objects.find(object => object.type === 'qr' && isScannedCode(object));
      if (code && isScannedCode(code)) onValue(code.value);
    },
  });
}
