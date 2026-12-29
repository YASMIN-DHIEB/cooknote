import type { CameraOutput } from 'react-native-vision-camera';
import { useBarcodeScannerOutput, type TargetBarcodeFormat } from 'react-native-vision-camera-barcode-scanner';
import type { ScannerOutputOptions } from './RecipeQrScannerOutput';

const QR_FORMATS: TargetBarcodeFormat[] = ['qr-code'];

export function useRecipeQrScannerOutput({ onValue, onError }: ScannerOutputOptions): CameraOutput {
  return useBarcodeScannerOutput({
    barcodeFormats: QR_FORMATS,
    onBarcodeScanned(barcodes) {
      const code = barcodes.find(barcode => barcode.format === 'qr-code');
      if (code) onValue(code.rawValue);
    },
    onError,
  });
}
