import React from 'react';
import { act, create } from 'react-test-renderer';
import type { ReactTestRenderer } from 'react-test-renderer';
import { FileSystem } from 'react-native-file-access';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
  usePhotoOutput,
} from 'react-native-vision-camera';
import {
  copyRecipeImageToPrivateStorage,
  deleteRecipeImage,
} from '../src/services/recipeImageService';
import { RecipeCameraCapture } from '../src/components/organisms/RecipeCameraCapture';

jest.mock('react-native-vision-camera', () => {
  const MockReact = require('react') as typeof import('react');
  const { View: MockView } = require('react-native') as typeof import('react-native');

  return {
    Camera: ({
      onStarted,
      onError,
    }: {
      onStarted?: () => void;
      onError?: (error: Error) => void;
    }) => {
      MockReact.useEffect(() => {
        onStarted?.();
      }, [onStarted]);
      return MockReact.createElement(
        MockView,
        { testID: 'vision-camera-preview', onError } as never,
      );
    },
    useCameraDevice: jest.fn(),
    useCameraPermission: jest.fn(),
    usePhotoOutput: jest.fn(),
  };
});

jest.mock('react-native-file-access', () => ({
  FileSystem: { unlink: jest.fn() },
}));

jest.mock('../src/services/recipeImageService', () => ({
  copyRecipeImageToPrivateStorage: jest.fn(),
  deleteRecipeImage: jest.fn(),
}));

const mockUseCameraPermission = jest.mocked(useCameraPermission);
const mockUseCameraDevice = jest.mocked(useCameraDevice);
const mockUsePhotoOutput = jest.mocked(usePhotoOutput);
const mockCapturePhotoToFile = jest.fn();
const mockCopyRecipeImageToPrivateStorage = jest.mocked(copyRecipeImageToPrivateStorage);
const mockDeleteRecipeImage = jest.mocked(deleteRecipeImage);
const mockUnlink = jest.mocked(FileSystem.unlink);

function renderCamera(
  onPhotoCaptured: (path: string) => void = jest.fn(),
  onCancel: () => void = jest.fn(),
): ReactTestRenderer {
  let renderer: ReactTestRenderer | undefined;
  act(() => {
    renderer = create(
      <RecipeCameraCapture onCancel={onCancel} onPhotoCaptured={onPhotoCaptured} />,
    );
  });
  if (renderer === undefined) {
    throw new Error('Recipe camera did not render.');
  }
  return renderer;
}

describe('RecipeCameraCapture', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseCameraPermission.mockReturnValue({
      canRequestPermission: false,
      hasPermission: false,
      requestPermission: jest.fn().mockResolvedValue(false),
      status: 'denied',
    });
    mockUseCameraDevice.mockReturnValue(undefined);
    mockUsePhotoOutput.mockReturnValue({
      capturePhotoToFile: mockCapturePhotoToFile,
    } as unknown as ReturnType<typeof usePhotoOutput>);
    mockCapturePhotoToFile.mockResolvedValue({ filePath: '/cache/recipe-shot.jpg' });
    mockCopyRecipeImageToPrivateStorage.mockResolvedValue('recipe-images/stored-shot.jpg');
    mockDeleteRecipeImage.mockResolvedValue(true);
    mockUnlink.mockResolvedValue(undefined);
  });

  it('shows denied permission guidance and allows cancelling', () => {
    const onCancel = jest.fn();
    const renderer = renderCamera(jest.fn(), onCancel);

    expect(renderer.root.findAllByProps({ testID: 'vision-camera-preview' })).toHaveLength(0);
    expect(renderer.root.findByProps({ accessibilityRole: 'alert' }).props.children).toContain(
      'réglages',
    );

    act(() => {
      renderer.root.findByProps({ accessibilityLabel: 'Annuler la photo' }).props.onPress();
    });
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('requests permission and reports a denial', async () => {
    const requestPermission = jest.fn().mockResolvedValue(false);
    mockUseCameraPermission.mockReturnValue({
      canRequestPermission: true,
      hasPermission: false,
      requestPermission,
      status: 'not-determined',
    });
    const renderer = renderCamera();

    await act(async () => {
      await renderer.root.findByProps({ accessibilityLabel: 'Autoriser l’appareil photo' }).props.onPress();
    });

    expect(requestPermission).toHaveBeenCalledTimes(1);
    expect(
      renderer.root
        .findAllByProps({ accessibilityRole: 'alert' })
        .some((alert) => String(alert.props.children).includes('refusé')),
    ).toBe(true);
  });

  it('reports when no rear camera device is available', () => {
    mockUseCameraPermission.mockReturnValue({
      canRequestPermission: false,
      hasPermission: true,
      requestPermission: jest.fn(),
      status: 'authorized',
    });
    const renderer = renderCamera();

    expect(renderer.root.findByProps({ accessibilityRole: 'alert' }).props.children).toContain(
      'Aucun appareil photo',
    );
    expect(renderer.root.findAllByProps({ testID: 'vision-camera-preview' })).toHaveLength(0);
  });

  it('copies a captured file before deleting the temporary source and returns only the stored path', async () => {
    mockUseCameraPermission.mockReturnValue({
      canRequestPermission: false,
      hasPermission: true,
      requestPermission: jest.fn(),
      status: 'authorized',
    });
    mockUseCameraDevice.mockReturnValue({ id: 'back-camera' } as ReturnType<typeof useCameraDevice>);
    const onPhotoCaptured = jest.fn();
    const renderer = renderCamera(onPhotoCaptured);

    await act(async () => {
      await renderer.root.findByProps({ accessibilityLabel: 'Prendre une photo de recette' }).props.onPress();
    });

    expect(mockUsePhotoOutput).toHaveBeenCalledWith({ containerFormat: 'jpeg' });
    expect(mockCapturePhotoToFile).toHaveBeenCalledWith({}, {});
    expect(mockCopyRecipeImageToPrivateStorage).toHaveBeenCalledWith(
      'file:///cache/recipe-shot.jpg',
      'recipe-shot.jpg',
      'image/jpeg',
    );
    expect(mockUnlink).toHaveBeenCalledWith('/cache/recipe-shot.jpg');
    expect(mockCopyRecipeImageToPrivateStorage.mock.invocationCallOrder[0]).toBeLessThan(
      mockUnlink.mock.invocationCallOrder[0] ?? Number.POSITIVE_INFINITY,
    );
    expect(onPhotoCaptured).toHaveBeenCalledWith('recipe-images/stored-shot.jpg');
  });

  it('does not delete the temporary file when copying fails', async () => {
    mockUseCameraPermission.mockReturnValue({
      canRequestPermission: false,
      hasPermission: true,
      requestPermission: jest.fn(),
      status: 'authorized',
    });
    mockUseCameraDevice.mockReturnValue({ id: 'back-camera' } as ReturnType<typeof useCameraDevice>);
    mockCopyRecipeImageToPrivateStorage.mockRejectedValue(new Error('copy failed'));
    const onPhotoCaptured = jest.fn();
    const renderer = renderCamera(onPhotoCaptured);

    await act(async () => {
      await renderer.root.findByProps({ accessibilityLabel: 'Prendre une photo de recette' }).props.onPress();
    });

    expect(mockUnlink).not.toHaveBeenCalled();
    expect(onPhotoCaptured).not.toHaveBeenCalled();
    expect(renderer.root.findByProps({ accessibilityRole: 'alert' }).props.children).toContain(
      'Réessayez',
    );
  });

  it('uses the camera error callback to show a recoverable error', () => {
    mockUseCameraPermission.mockReturnValue({
      canRequestPermission: false,
      hasPermission: true,
      requestPermission: jest.fn(),
      status: 'authorized',
    });
    mockUseCameraDevice.mockReturnValue({ id: 'back-camera' } as ReturnType<typeof useCameraDevice>);
    const renderer = renderCamera();
    const camera = renderer.root.findByProps({ testID: 'vision-camera-preview' });

    act(() => {
      camera.props.onError(new Error('camera failed'));
    });

    expect(renderer.root.findByProps({ accessibilityRole: 'alert' }).props.children).toContain(
      'erreur',
    );
    const retryButton = renderer.root.findByProps({
      accessibilityLabel: 'Réessayer de démarrer la caméra',
    });

    act(() => {
      retryButton.props.onPress();
    });

    expect(
      renderer.root.findAllByProps({
        accessibilityLabel: 'Réessayer de démarrer la caméra',
      }),
    ).toHaveLength(0);
  });
});
