import * as Application from 'expo-application';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const DEVICE_ID_KEY = 'thanaweya_android_device_id';

function generateFallbackId(): string {
  const chars = 'abcdef0123456789';
  let id = '';
  for (let i = 0; i < 16; i += 1) {
    id += chars[Math.floor(Math.random() * chars.length)];
  }
  return `android-${id}`;
}

export async function getDeviceId(): Promise<string> {
  // Check if already persisted
  try {
    const existing = await SecureStore.getItemAsync(DEVICE_ID_KEY);
    if (existing) {
      return existing;
    }
  } catch {
    // Continue to fetch hardware ID
  }

  let deviceId: string | null = null;
  if (Platform.OS === 'android') {
    deviceId = Application.getAndroidId();
  }

  if (!deviceId || deviceId === '9774d56d682e549c') {
    // Known Android emulator default or missing ID -> generate fallback
    deviceId = generateFallbackId();
  }

  try {
    await SecureStore.setItemAsync(DEVICE_ID_KEY, deviceId);
  } catch {
    // Best-effort storage
  }

  return deviceId;
}
