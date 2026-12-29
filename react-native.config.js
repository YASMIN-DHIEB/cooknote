module.exports = {
  dependencies: {
    'react-native-vision-camera-barcode-scanner': {
      platforms: {
        // iOS uses VisionCamera's native Object Output without Google ML Kit.
        ios: null,
      },
    },
  },
};
