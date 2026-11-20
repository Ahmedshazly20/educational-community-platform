import { ExpoConfig, ConfigContext } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => {
  const isProduction = process.env.EAS_BUILD_PROFILE === 'production';
  const androidPackage = process.env.ANDROID_PACKAGE;

  if (isProduction && !androidPackage) {
    throw new Error(
      'FATAL: ANDROID_PACKAGE environment variable must be defined for production builds! A package ID cannot be changed after publishing.'
    );
  }

  const resolvedPackage =
    androidPackage || 'com.thanaweya.student.preview';

  return {
    ...config,
    name: 'مجتمع ثانوية عامة',
    slug: 'thanaweya-community',
    version: '1.0.0',
    orientation: 'portrait',
    icon: './assets/images/icon.png',
    scheme: 'thanaweya',
    userInterfaceStyle: 'light', // Light theme only
    splash: {
      image: './assets/images/splash.png',
      resizeMode: 'contain',
      backgroundColor: '#187750',
    },
    extra: {
      eas: {
        projectId: process.env.EAS_PROJECT_ID || 'thanaweya-community-id',
      },
    },
    android: {
      package: resolvedPackage,
      adaptiveIcon: {
        foregroundImage: './assets/images/adaptive-icon.png',
        backgroundColor: '#187750',
      },
      permissions: [
        'INTERNET',
        'POST_NOTIFICATIONS',
        'CAMERA',
        'READ_MEDIA_IMAGES',
        'VIBRATE',
      ],
      allowBackup: false, // Release hardening: backup disabled
      supportsRtl: true,
      googleServicesFile: process.env.GOOGLE_SERVICES_JSON || './google-services.json',
    },
    plugins: [
      'expo-router',
      [
        'expo-font',
        {
          fonts: [
            './assets/fonts/IBMPlexSansArabic-Regular.ttf',
            './assets/fonts/IBMPlexSansArabic-Medium.ttf',
            './assets/fonts/IBMPlexSansArabic-SemiBold.ttf',
            './assets/fonts/IBMPlexSansArabic-Bold.ttf',
          ],
        },
      ],
      [
        'expo-screen-orientation',
        {
          initialOrientation: 'PORTRAIT_UP',
        },
      ],
    ],
  };
};
