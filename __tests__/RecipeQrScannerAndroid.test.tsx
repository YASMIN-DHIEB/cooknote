import React from 'react';
import { AppState, Platform, Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { useIsFocused } from '@react-navigation/native';
import { Camera, useCameraDevice, useCameraPermission } from 'react-native-vision-camera';
import { useBarcodeScannerOutput } from 'react-native-vision-camera-barcode-scanner';
import { RecipeQrScannerScreen } from '../src/screens/RecipeQrScannerScreen';

jest.mock('@react-navigation/native', () => ({ useIsFocused: jest.fn(() => true) }));
jest.mock('react-native/Libraries/AppState/AppState', () => ({
  __esModule: true,
  default: { currentState: 'active', addEventListener: jest.fn(() => ({ remove: jest.fn() })) },
}));
jest.mock('../src/screens/RecipeQrScannerOutput', () => require('../src/screens/RecipeQrScannerOutput.android'));
jest.mock('react-native-vision-camera', () => ({
  Camera: () => null,
  useCameraDevice: jest.fn(),
  useCameraPermission: jest.fn(),
}));
jest.mock('react-native-vision-camera-barcode-scanner', () => ({
  useBarcodeScannerOutput: jest.fn(() => ({})),
}));

let renderer: ReactTestRenderer;
const requestPermission = jest.fn();

function press(label: string) {
  const text = renderer.root.findAllByType(Text).find(node => node.props.children === label);
  let button = text?.parent;
  while (button && typeof button.props.onPress !== 'function') button = button.parent;
  if (!button) throw new Error(`Button not found: ${label}`);
  button.props.onPress();
}

function output() {
  const options = jest.mocked(useBarcodeScannerOutput).mock.calls.at(-1)?.[0];
  if (!options) throw new Error('Scanner output unavailable.');
  return options;
}

function scan(rawValue: string) {
  const options = output();
  options.onBarcodeScanned([{ format: 'qr-code', rawValue } as Parameters<typeof options.onBarcodeScanned>[0][number]]);
}

function messages() {
  return renderer.root.findAllByType(Text).map(node => node.props.children);
}

beforeEach(() => {
  jest.replaceProperty(Platform, 'OS', 'android');
  jest.mocked(useIsFocused).mockReturnValue(true);
  jest.mocked(useCameraDevice).mockReturnValue({ id: 'back' } as ReturnType<typeof useCameraDevice>);
  jest.mocked(useCameraPermission).mockReturnValue({
    status: 'authorized', hasPermission: true, canRequestPermission: false, requestPermission,
  } as ReturnType<typeof useCameraPermission>);
});

afterEach(() => {
  act(() => renderer?.unmount());
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

it('restricts scanning to QR and handles invalid, missing and duplicate results', () => {
  const onRecipe = jest.fn().mockReturnValue(false);
  act(() => { renderer = create(<RecipeQrScannerScreen onCancel={jest.fn()} onRecipe={onRecipe} />); });
  expect(output().barcodeFormats).toEqual(['qr-code']);
  act(() => scan('not a recipe'));
  expect(messages()).toContain('This is not a CookNote recipe QR code.');
  expect(renderer.root.findAllByType(Camera)).toHaveLength(0);
  act(() => press('Try again'));
  act(() => scan('cooknote:recipe:missing'));
  expect(messages()).toContain('Recipe not found in your catalogue.');
  act(() => press('Try again'));
  const callback = output().onBarcodeScanned;
  onRecipe.mockReturnValue(true);
  act(() => { scan('cooknote:recipe:recipe-1'); callback([{ format: 'qr-code', rawValue: 'cooknote:recipe:recipe-1' } as Parameters<typeof callback>[0][number]]); });
  expect(onRecipe).toHaveBeenCalledTimes(2);
  expect(onRecipe).toHaveBeenLastCalledWith('recipe-1');
  expect(renderer.root.findAllByType(Camera)).toHaveLength(0);
});

it('releases the camera on blur and ignores stale callbacks', () => {
  const onRecipe = jest.fn();
  const element = <RecipeQrScannerScreen onCancel={jest.fn()} onRecipe={onRecipe} />;
  act(() => { renderer = create(element); });
  const callback = output().onBarcodeScanned;
  jest.mocked(useIsFocused).mockReturnValue(false);
  act(() => renderer.update(<RecipeQrScannerScreen onCancel={jest.fn()} onRecipe={onRecipe} />));
  expect(renderer.root.findAllByType(Camera)).toHaveLength(0);
  act(() => callback([{ format: 'qr-code', rawValue: 'cooknote:recipe:recipe-1' } as Parameters<typeof callback>[0][number]]));
  expect(onRecipe).not.toHaveBeenCalled();
});

it('handles scanner errors and allows retry', () => {
  act(() => { renderer = create(<RecipeQrScannerScreen onCancel={jest.fn()} onRecipe={jest.fn()} />); });
  act(() => output().onError(new Error('Scanner failed')));
  expect(messages()).toContain('The camera could not start or scan. Please try again.');
  expect(renderer.root.findAllByType(Camera)).toHaveLength(0);
  act(() => press('Try again'));
  expect(renderer.root.findAllByType(Camera)).toHaveLength(1);
});

it('rechecks unavailable cameras on retry and releases scanning in background', () => {
  jest.mocked(useCameraDevice).mockReturnValue(undefined);
  const onRecipe = jest.fn();
  act(() => { renderer = create(<RecipeQrScannerScreen onCancel={jest.fn()} onRecipe={onRecipe} />); });
  const calls = jest.mocked(useCameraDevice).mock.calls.length;
  act(() => press('Try again'));
  expect(jest.mocked(useCameraDevice).mock.calls.length).toBeGreaterThan(calls);
  expect(renderer.root.findAllByType(Camera)).toHaveLength(0);
  jest.mocked(useCameraDevice).mockReturnValue({ id: 'back' } as ReturnType<typeof useCameraDevice>);
  act(() => press('Try again'));
  expect(renderer.root.findAllByType(Camera)).toHaveLength(1);
  const callback = output().onBarcodeScanned;
  const listener = jest.mocked(AppState.addEventListener).mock.calls.find(call => call[0] === 'change')?.[1];
  if (!listener) throw new Error('AppState listener missing.');
  act(() => listener('background'));
  expect(renderer.root.findAllByType(Camera)).toHaveLength(0);
  act(() => callback([{ format: 'qr-code', rawValue: 'cooknote:recipe:recipe-1' } as Parameters<typeof callback>[0][number]]));
  expect(onRecipe).not.toHaveBeenCalled();
  act(() => listener('active'));
  expect(renderer.root.findAllByType(Camera)).toHaveLength(1);
});

it('handles denied permission and request errors without starting a camera', async () => {
  requestPermission.mockResolvedValueOnce(false).mockRejectedValueOnce(new Error('Permission error'));
  jest.mocked(useCameraPermission).mockReturnValue({
    status: 'not-determined', hasPermission: false, canRequestPermission: true, requestPermission,
  } as ReturnType<typeof useCameraPermission>);
  await act(async () => { renderer = create(<RecipeQrScannerScreen onCancel={jest.fn()} onRecipe={jest.fn()} />); });
  await act(async () => { press('Allow camera'); });
  expect(messages()).toContain('Camera permission was denied. You can enable it in CookNote settings.');
  await act(async () => { press('Allow camera'); });
  expect(messages()).toContain('Camera permission could not be requested.');
  expect(renderer.root.findAllByType(Camera)).toHaveLength(0);
});
