import React from 'react';
import { Platform, Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { useIsFocused } from '@react-navigation/native';
import { useCameraPermission, useObjectOutput } from 'react-native-vision-camera';
import { RecipeQrScannerScreen } from '../src/screens/RecipeQrScannerScreen';

jest.mock('@react-navigation/native', () => ({ useIsFocused: jest.fn(() => true) }));
jest.mock('react-native/Libraries/AppState/AppState', () => ({
  __esModule: true,
  default: { currentState: 'active', addEventListener: () => ({ remove: jest.fn() }) },
}));

jest.mock('react-native-vision-camera', () => ({
  Camera: () => null,
  isScannedCode: (object: { value?: string }) => 'value' in object,
  useCameraDevice: () => ({ id: 'back' }),
  useCameraPermission: jest.fn(),
  useObjectOutput: jest.fn(() => ({})),
}));

let renderer: ReactTestRenderer;
const requestPermission = jest.fn();

beforeEach(() => {
  jest.mocked(useIsFocused).mockReturnValue(true);
});

function press(label: string): void {
  const text = renderer.root.findAllByType(Text).find(node => node.props.children === label);
  let button = text?.parent;
  while (button && typeof button.props.onPress !== 'function') button = button.parent;
  if (!button) throw new Error(`Button not found: ${label}`);
  button.props.onPress();
}

function scan(value: string): void {
  const options = jest.mocked(useObjectOutput).mock.calls.at(-1)?.[0];
  if (!options?.onObjectsScanned) throw new Error('Scanner callback unavailable.');
  options.onObjectsScanned([{ type: 'qr', value } as unknown as Parameters<NonNullable<typeof options.onObjectsScanned>>[0][number]]);
}

afterEach(async () => {
  await act(async () => { renderer?.unmount(); });
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

it('does not create a camera output when the screen is unfocused', async () => {
  jest.replaceProperty(Platform, 'OS', 'ios');
  jest.mocked(useIsFocused).mockReturnValue(false);
  jest.mocked(useCameraPermission).mockReturnValue({
    status: 'authorized', hasPermission: true, canRequestPermission: false, requestPermission,
  } as ReturnType<typeof useCameraPermission>);
  const cancel = jest.fn();
  await act(async () => { renderer = create(<RecipeQrScannerScreen onCancel={cancel} onRecipe={jest.fn()} />); });
  expect(jest.mocked(useObjectOutput)).not.toHaveBeenCalled();
  await act(async () => { press('Close'); });
  expect(cancel).toHaveBeenCalled();
  jest.mocked(useIsFocused).mockReturnValue(true);
});

it('handles permission denial, invalid codes, missing recipes and a valid scan on iOS', async () => {
  jest.replaceProperty(Platform, 'OS', 'ios');
  requestPermission.mockResolvedValue(false);
  jest.mocked(useCameraPermission).mockReturnValue({
    status: 'not-determined', hasPermission: false, canRequestPermission: true, requestPermission,
  } as ReturnType<typeof useCameraPermission>);
  const onRecipe = jest.fn().mockReturnValue(false);
  await act(async () => { renderer = create(<RecipeQrScannerScreen onCancel={jest.fn()} onRecipe={onRecipe} />); });
  await act(async () => { press('Allow camera'); });
  expect(renderer.root.findAllByType(Text).some(node => String(node.props.children).includes('permission was denied'))).toBe(true);
  jest.mocked(useCameraPermission).mockReturnValue({
    status: 'authorized', hasPermission: true, canRequestPermission: false, requestPermission,
  } as ReturnType<typeof useCameraPermission>);
  await act(async () => { renderer.update(<RecipeQrScannerScreen onCancel={jest.fn()} onRecipe={onRecipe} />); });
  await act(async () => { scan('https://example.com'); });
  expect(onRecipe).not.toHaveBeenCalled();
  await act(async () => { press('Try again'); });
  await act(async () => { scan('cooknote:recipe:missing'); });
  expect(onRecipe).toHaveBeenCalledWith('missing');
  await act(async () => { press('Try again'); });
  onRecipe.mockReturnValue(true);
  await act(async () => { scan('cooknote:recipe:recipe-1'); scan('cooknote:recipe:recipe-1'); });
  expect(onRecipe).toHaveBeenCalledTimes(2);
  expect(onRecipe).toHaveBeenLastCalledWith('recipe-1');
});
