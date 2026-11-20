import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { KeyValueStorage } from '@thanaweya/student-core';

const CHUNK_SIZE = 1800; // SecureStore max is 2048 bytes; 1800 provides safety margin

/**
 * In-house chunked SecureStore storage adapter for Supabase session persistence.
 * Splits large JWT tokens into <= 1800-byte slices.
 */
export class SecureStoreChunkedAdapter {
  static async getItem(key: string): Promise<string | null> {
    try {
      const countStr = await SecureStore.getItemAsync(`${key}__chunks`);
      if (!countStr) {
        // Fallback for unchunked legacy values
        return await SecureStore.getItemAsync(key);
      }

      const count = parseInt(countStr, 10);
      if (Number.isNaN(count) || count <= 0) return null;

      let combined = '';
      for (let i = 0; i < count; i += 1) {
        const chunk = await SecureStore.getItemAsync(`${key}__chunk_${i}`);
        if (chunk === null) return null;
        combined += chunk;
      }
      return combined;
    } catch {
      return null;
    }
  }

  static async setItem(key: string, value: string): Promise<void> {
    try {
      // First clean up any previous chunks
      await this.removeItem(key);

      const chunksCount = Math.ceil(value.length / CHUNK_SIZE);
      for (let i = 0; i < chunksCount; i += 1) {
        const slice = value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
        await SecureStore.setItemAsync(`${key}__chunk_${i}`, slice);
      }
      await SecureStore.setItemAsync(`${key}__chunks`, String(chunksCount));
    } catch {
      // Handle storage write errors gracefully
    }
  }

  static async removeItem(key: string): Promise<void> {
    try {
      const countStr = await SecureStore.getItemAsync(`${key}__chunks`);
      if (countStr) {
        const count = parseInt(countStr, 10);
        for (let i = 0; i < count; i += 1) {
          await SecureStore.deleteItemAsync(`${key}__chunk_${i}`);
        }
        await SecureStore.deleteItemAsync(`${key}__chunks`);
      }
      await SecureStore.deleteItemAsync(key);
    } catch {
      // Ignore deletion errors
    }
  }
}

/**
 * AsyncStorage KeyValueStorage wrapper for non-sensitive data:
 * - Answer queue
 * - UI preferences
 * - Push token cache
 * - Version check cache
 */
export class AsyncStorageAdapter implements KeyValueStorage {
  async getItem(key: string): Promise<string | null> {
    try {
      return await AsyncStorage.getItem(key);
    } catch {
      return null;
    }
  }

  async setItem(key: string, value: string): Promise<void> {
    try {
      await AsyncStorage.setItem(key, value);
    } catch {
      // Persistence error handled
    }
  }

  async removeItem(key: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(key);
    } catch {
      // Deletion error handled
    }
  }
}

export const appKeyValueStorage = new AsyncStorageAdapter();
