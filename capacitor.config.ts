import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'vn.motosos.night',
  appName: 'MotoSOS',
  webDir: 'dist',
  backgroundColor: '#13693E',
  server: {
    androidScheme: 'https',
    iosScheme: 'https',
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  ios: {
    contentInset: 'automatic',
    scheme: 'MotoSOS',
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      backgroundColor: '#13693E',
    },
  },
};

export default config;
