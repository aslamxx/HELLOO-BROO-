// Capacitor configuration for wrapping AEON natively on Android and iOS
const config = {
  appId: 'app.aeon.mobile',
  appName: 'AEON',
  webDir: '../dist',
  backgroundColor: '#08080A',
  server: {
    androidScheme: 'https',
    iosScheme: 'https',
  },
  ios: {
    contentInset: 'automatic',
    allowsLinkPreview: false,
  },
  android: {
    backgroundColor: '#08080A',
  },
};

export default config;
