import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const LAST_PUSH_TOKEN_KEY = 'thanaweya_last_push_token';

// Configure foreground banner behavior
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export async function setupPushNotifications(
  claimEndpointUrl?: string,
  authToken?: string
): Promise<string | null> {
  if (Platform.OS !== 'android') return null;
  if (!Device.isDevice) {
    // Simulator/emulator
    return null;
  }

  // 1. Create Default Notification Channel
  await Notifications.setNotificationChannelAsync('default', {
    name: 'الإشعارات',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#187750',
    sound: 'default',
  });

  // 2. Check and request permission
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    return null;
  }

  // 3. Obtain Expo Push Token
  let token: string | null = null;
  try {
    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      Constants.easConfig?.projectId;

    const tokenData = await Notifications.getExpoPushTokenAsync({ projectId });
    token = tokenData.data;
  } catch {
    return null;
  }

  if (!token) return null;

  // Persist local cache
  await AsyncStorage.setItem(LAST_PUSH_TOKEN_KEY, token);

  // 4. Register with Supabase Edge Function `claim-push-token` if URL & token are provided
  if (claimEndpointUrl && authToken) {
    try {
      await fetch(claimEndpointUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ token, action: 'claim' }),
      });
    } catch {
      // Best-effort network registration
    }
  }

  return token;
}

export async function releasePushToken(
  claimEndpointUrl?: string,
  authToken?: string
): Promise<void> {
  try {
    const token = await AsyncStorage.getItem(LAST_PUSH_TOKEN_KEY);
    if (token && claimEndpointUrl && authToken) {
      await fetch(claimEndpointUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ token, action: 'release' }),
      });
    }
    await AsyncStorage.removeItem(LAST_PUSH_TOKEN_KEY);
  } catch {
    // Ignore release failure on logout
  }
}
