import * as ScreenCapture from 'expo-screen-capture';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';

const EXAM_KEEP_AWAKE_TAG = 'exam_attempt_session';

/**
 * Enables screenshot prevention (FLAG_SECURE) and keeps screen awake.
 * Used exclusively during high-stakes exam attempts.
 */
export async function enableExamScreenSecurity(): Promise<void> {
  try {
    await ScreenCapture.preventScreenCaptureAsync();
  } catch {
    // Ignore on unsupported platforms
  }

  try {
    await activateKeepAwakeAsync(EXAM_KEEP_AWAKE_TAG);
  } catch {
    // Ignore
  }
}

/**
 * Releases screenshot prevention and deactivates keep-awake.
 * ALWAYS called on exam exit, submission, unmount, or crash cleanup.
 */
export async function disableExamScreenSecurity(): Promise<void> {
  try {
    await ScreenCapture.allowScreenCaptureAsync();
  } catch {
    // Ignore
  }

  try {
    deactivateKeepAwake(EXAM_KEEP_AWAKE_TAG);
  } catch {
    // Ignore
  }
}
