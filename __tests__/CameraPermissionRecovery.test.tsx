import React from 'react';
import { Linking, Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { useCameraPermission } from 'react-native-vision-camera';
import { useCameraPermissionRecovery } from '../src/hooks/useCameraPermissionRecovery';
import { CameraPermissionNotice } from '../src/components/molecules/CameraPermissionNotice';

jest.mock('react-native-vision-camera', () => ({ useCameraPermission: jest.fn() }));
const request = jest.fn();
let renderer: ReactTestRenderer;

function Harness() {
  const permission = useCameraPermissionRecovery();
  return permission.hasPermission ? <Text>Camera ready</Text> : <CameraPermissionNotice permission={permission} language="fr" />;
}
function status(value: 'not-determined' | 'authorized' | 'denied' | 'restricted') {
  jest.mocked(useCameraPermission).mockReturnValue({
    status: value, hasPermission: value === 'authorized', canRequestPermission: value === 'not-determined', requestPermission: request,
  });
}
function button(label: string) {
  const node = renderer.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function').at(-1);
  if (!node) throw new Error(`Missing button ${label}`);
  return node;
}
function messages() {
  return renderer.root.findAllByType(Text).map(n => n.props.children);
}
beforeEach(() => {
  jest.clearAllMocks();
  status('not-determined');
  act(() => { renderer = create(<Harness />); });
});
afterEach(() => { act(() => renderer.unmount()); jest.restoreAllMocks(); });

it('requests only on action and offers settings after denial', async () => {
  request.mockResolvedValue(false);
  expect(request).not.toHaveBeenCalled();
  await act(async () => { button('Autoriser l’appareil photo').props.onPress(); });
  expect(request).toHaveBeenCalledTimes(1);
  expect(messages()).toContain('L’accès à la caméra a été refusé. Autorisez-le dans les réglages de CookNote.');
  expect(button('Ouvrir les réglages')).toBeDefined();
});

it('does not request permanently denied or restricted permissions and handles settings failure', async () => {
  status('restricted');
  act(() => renderer.update(<Harness />));
  expect(renderer.root.findAll(n => n.props.accessibilityLabel === 'Autoriser l’appareil photo')).toHaveLength(0);
  jest.spyOn(Linking, 'openSettings').mockRejectedValue(new Error('Unavailable'));
  await act(async () => { button('Ouvrir les réglages').props.onPress(); });
  expect(request).not.toHaveBeenCalled();
  expect(messages()).toContain('Impossible d’ouvrir les réglages. Ouvrez-les manuellement.');
});

it('opens settings and reflects permission granted on return', async () => {
  status('denied');
  act(() => renderer.update(<Harness />));
  const open = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
  await act(async () => { button('Ouvrir les réglages').props.onPress(); });
  expect(open).toHaveBeenCalledTimes(1);
  status('authorized');
  act(() => renderer.update(<Harness />));
  expect(messages()).toContain('Camera ready');
});
